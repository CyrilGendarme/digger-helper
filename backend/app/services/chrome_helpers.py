import atexit
import logging
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import contextmanager
from typing import Iterator, Literal, Optional, overload

from selenium import webdriver
from selenium.webdriver.chrome.options import Options

logger = logging.getLogger(__name__)


# ── Headless sessions that always clean up after themselves ──────────────────
#
# Each session gets its own profile folder. That folder is how its browser is
# found again: chromedriver only knows the process it started, and some Chrome
# builds (Ubuntu's snap Chromium) run the real browser as a separate process
# that outlives it. Without an explicit folder, chromedriver also uses one in
# /tmp, which snap Chromium cannot see: start-up then times out and leaves the
# browser running.
#
# Safeguards, from the normal path to the worst case:
#   1. headless_chrome() is a context manager: the browser is stopped on any
#      exit, exception or not.
#   2. Page loads and scripts time out, so a hung page cannot hold a session.
#   3. At most MAX_SESSIONS browsers run at once; extra requests wait, then fail
#      with BrowserUnavailable.
#   4. Stopping escalates: quit, SIGTERM, SIGKILL, then systemd scope stop
#      (snap). A browser that survives keeps its folder so the reaper retries.
#   5. Each folder records its owner process. reap_stale_runs() stops sessions
#      whose owner is gone (a crashed or killed backend), and browsers still
#      running from a deleted folder. The backend runs it at start-up and every
#      minute (BrowserJanitor).
#   6. stop_all_sessions() runs on shutdown (FastAPI lifespan and atexit).

OWNER_FILE = ".digger-owner"
RUN_PREFIX = "run-"
MAX_SESSIONS = 2
SLOT_WAIT_SECONDS = 15.0
PAGE_LOAD_TIMEOUT_SECONDS = 15
SCRIPT_TIMEOUT_SECONDS = 15
# No session lives this long (page loads time out): older folders are leftovers.
STALE_RUN_SECONDS = 300.0


class BrowserUnavailable(RuntimeError):
    """No browser slot became free in time."""


_lock = threading.Lock()
_active: dict[str, Optional[webdriver.Chrome]] = {}
_slots = threading.BoundedSemaphore(MAX_SESSIONS)


def _own_cmdlines():
    """(pid, raw cmdline) for this user's processes, this one excluded (Linux /proc)."""
    uid = os.getuid() if hasattr(os, "getuid") else None
    try:
        entries = os.listdir("/proc")
    except OSError:
        return  # not Linux: nothing to find
    for entry in entries:
        if not entry.isdigit() or int(entry) == os.getpid():
            continue
        try:
            if uid is not None and os.stat(f"/proc/{entry}").st_uid != uid:
                continue
            with open(f"/proc/{entry}/cmdline", "rb") as f:
                yield int(entry), f.read()
        except OSError:
            continue  # exited meanwhile, or not ours


def _flag_values(cmdline: bytes, prefix: bytes):
    """Values of "<prefix>..." arguments. Chrome rewrites its command line as one
    space-separated string, so a value ends at a NUL, a space or the end."""
    start = cmdline.find(prefix)
    while start != -1:
        end = start + len(prefix)
        if start == 0 or cmdline[start - 1:start] in (b"\0", b" "):
            stop = end
            while stop < len(cmdline) and cmdline[stop:stop + 1] not in (b"\0", b" "):
                stop += 1
            yield cmdline[end:stop]
        start = cmdline.find(prefix, end)


def browser_pids_using(user_data_dir: str) -> list[int]:
    """PIDs of this user's processes started with --user-data-dir=<user_data_dir> (Linux)."""
    target = user_data_dir.encode()
    return [
        pid for pid, cmdline in _own_cmdlines()
        if any(v == target for v in _flag_values(cmdline, b"--user-data-dir="))
    ]


def _browser_run_dirs(runs_dir: str) -> set[str]:
    """Session folders that running browsers use, whether or not the folder still exists."""
    prefix = os.path.join(runs_dir, RUN_PREFIX).encode()
    found = set()
    for _pid, cmdline in _own_cmdlines():
        for value in _flag_values(cmdline, b"--user-data-dir="):
            if value.startswith(prefix) and b"/" not in value[len(prefix):]:
                found.add(os.fsdecode(value))
    return found


def _process_token(pid: int) -> Optional[str]:
    """"<pid>:<start time>": unlike a bare PID, never matches a later process."""
    try:
        with open(f"/proc/{pid}/stat", "rb") as f:
            fields = f.read().rsplit(b")", 1)[1].split()
        return f"{pid}:{fields[19].decode()}"
    except (OSError, IndexError):
        return None


def _write_owner(run_dir: str, chromedriver_pid: Optional[int] = None) -> None:
    lines = [f"backend {_process_token(os.getpid()) or os.getpid()}"]
    if chromedriver_pid:
        lines.append(f"chromedriver {_process_token(chromedriver_pid) or chromedriver_pid}")
    try:
        with open(os.path.join(run_dir, OWNER_FILE), "w") as f:
            f.write("\n".join(lines) + "\n")
    except OSError:
        pass


def _read_owner(run_dir: str) -> dict[str, str]:
    try:
        with open(os.path.join(run_dir, OWNER_FILE)) as f:
            return dict(line.split(" ", 1) for line in f.read().splitlines() if " " in line)
    except OSError:
        return {}


def _is_alive(token: str) -> bool:
    pid = token.split(":", 1)[0]
    return pid.isdigit() and _process_token(int(pid)) == token


def _snap_scope(pid: int) -> Optional[str]:
    """The systemd scope a snap app process runs in ("snap.chromium.chromium-<id>.scope")."""
    try:
        with open(f"/proc/{pid}/cgroup") as f:
            for line in f:
                unit = line.rstrip().rsplit("/", 1)[-1]
                if unit.startswith("snap.") and unit.endswith(".scope"):
                    return unit
    except OSError:
        pass
    return None


def _stop_scopes(scopes: set[str]) -> None:
    """Ask the user's systemd to stop these scopes (it may signal confined snaps)."""
    if not scopes or not shutil.which("systemctl"):
        return
    try:
        subprocess.run(
            ["systemctl", "--user", "stop", *sorted(scopes)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15, check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        pass


def kill_browsers_using(user_data_dir: str, grace_seconds: float = 3.0) -> int:
    """Stop every browser process using this profile folder. Returns how many were found.

    Snap Chromium (Ubuntu) runs under an AppArmor profile that refuses signals
    from confined senders, such as a backend started from VS Code. Each snap
    browser has its own systemd scope, so those are stopped through systemd.
    """
    pids = browser_pids_using(user_data_dir)
    if not pids:
        return 0
    for sig in (signal.SIGTERM, getattr(signal, "SIGKILL", signal.SIGTERM)):
        refused: set[str] = set()
        for pid in browser_pids_using(user_data_dir):
            try:
                os.kill(pid, sig)
            except PermissionError:
                scope = _snap_scope(pid)
                if scope:
                    refused.add(scope)
            except OSError:
                pass
        _stop_scopes(refused)
        deadline = time.monotonic() + grace_seconds
        while time.monotonic() < deadline and browser_pids_using(user_data_dir):
            time.sleep(0.1)
        if not browser_pids_using(user_data_dir):
            break
    logger.info("Stopped %d leftover browser process(es) | profile=%s", len(pids), user_data_dir)
    return len(pids)


def _kill_token(token: str) -> None:
    """Stop a process recorded as "<pid>:<start>" if it is still that process."""
    if _is_alive(token):
        try:
            os.kill(int(token.split(":", 1)[0]), getattr(signal, "SIGKILL", signal.SIGTERM))
        except OSError:
            pass


def start_headless_chrome(width: int, height: int, runs_dir: str) -> tuple[webdriver.Chrome, str]:
    """Start headless Chrome with a fresh profile folder in `runs_dir`.

    Returns the driver and its folder; pass both to stop_headless_chrome, or use
    headless_chrome() which does it for you. If Chrome cannot start, whatever it
    left running is stopped before raising.
    """
    os.makedirs(runs_dir, exist_ok=True)
    with _lock:  # create and register together: the reaper never sees it unregistered
        run_dir = tempfile.mkdtemp(prefix=RUN_PREFIX, dir=runs_dir)
        _active[run_dir] = None
    _write_owner(run_dir)
    driver: Optional[webdriver.Chrome] = None
    try:
        for flag in ("--headless=new", "--headless"):
            try:
                driver = webdriver.Chrome(options=_headless_options(flag, width, height, run_dir))
                break
            except Exception:
                # A failed start can leave the browser running: stop it before
                # retrying (some Linux builds need the legacy headless flag).
                kill_browsers_using(run_dir)
                if flag == "--headless":
                    raise
        assert driver is not None
        with _lock:
            _active[run_dir] = driver
        service_process = getattr(getattr(driver, "service", None), "process", None)
        _write_owner(run_dir, getattr(service_process, "pid", None))
        driver.set_page_load_timeout(PAGE_LOAD_TIMEOUT_SECONDS)
        driver.set_script_timeout(SCRIPT_TIMEOUT_SECONDS)
        return driver, run_dir
    except BaseException:
        stop_headless_chrome(driver, run_dir)
        raise


def stop_headless_chrome(driver: Optional[webdriver.Chrome], run_dir: str) -> bool:
    """Quit the driver, stop anything still using its profile, delete the folder.

    Never raises. Returns False if a browser survived: its folder is then kept,
    so the reaper finds it again.
    """
    try:
        if driver is not None:
            try:
                driver.quit()
            except Exception:
                logger.debug("driver.quit() failed | profile=%s", run_dir, exc_info=True)
        chromedriver = _read_owner(run_dir).get("chromedriver")
        if chromedriver:
            _kill_token(chromedriver)
        kill_browsers_using(run_dir)
        if browser_pids_using(run_dir):
            logger.error(
                "Browser still running after kill, will retry | profile=%s pids=%s",
                run_dir, browser_pids_using(run_dir),
            )
            return False
        shutil.rmtree(run_dir, ignore_errors=True)
        return True
    except Exception:
        logger.exception("Browser clean-up failed | profile=%s", run_dir)
        return False
    finally:
        with _lock:
            _active.pop(run_dir, None)


@contextmanager
def headless_chrome(
    width: int, height: int, runs_dir: str, slot_wait_seconds: float = SLOT_WAIT_SECONDS
) -> Iterator[webdriver.Chrome]:
    """A headless browser that is always stopped when the block exits.

    Raises BrowserUnavailable if MAX_SESSIONS browsers stay busy for
    `slot_wait_seconds`.
    """
    if not _slots.acquire(timeout=max(slot_wait_seconds, 0)):
        raise BrowserUnavailable(f"{MAX_SESSIONS} browsers already running")
    try:
        reap_stale_runs(runs_dir)
        driver, run_dir = start_headless_chrome(width, height, runs_dir)
        try:
            yield driver
        finally:
            stop_headless_chrome(driver, run_dir)
    finally:
        _slots.release()


def reap_stale_runs(runs_dir: str, older_than_seconds: float = STALE_RUN_SECONDS) -> int:
    """Stop sessions nobody will close: their backend is gone, they are older than
    the limit, or their folder was deleted with the browser still running.
    Sessions open in this process are left alone. Returns how many were reaped."""
    try:
        candidates = {
            os.path.join(runs_dir, n) for n in os.listdir(runs_dir) if n.startswith(RUN_PREFIX)
        }
    except OSError:
        candidates = set()
    candidates |= _browser_run_dirs(runs_dir)
    with _lock:  # after listing: anything listed was already registered, if it is ours
        candidates -= set(_active)
    cutoff = time.time() - older_than_seconds
    reaped = 0
    for path in sorted(candidates):
        try:
            too_old = os.path.getmtime(path) < cutoff
        except OSError:
            too_old = True  # folder gone, browser still running
        backend = _read_owner(path).get("backend")
        orphaned = backend is not None and not _is_alive(backend)
        mine = backend is not None and backend == _process_token(os.getpid())
        if too_old or orphaned or mine:
            logger.warning("Reaping abandoned browser session | profile=%s", path)
            stop_headless_chrome(None, path)
            reaped += 1
    return reaped


def stop_all_sessions() -> None:
    """Stop every browser this process started (shutdown)."""
    with _lock:
        sessions = list(_active.items())
    for run_dir, driver in sessions:
        stop_headless_chrome(driver, run_dir)


atexit.register(stop_all_sessions)


class BrowserJanitor:
    """Reaps abandoned sessions at start-up, then every `interval_seconds`."""

    def __init__(self, runs_dir: str, interval_seconds: float = 60.0):
        self.runs_dir = runs_dir
        self.interval_seconds = interval_seconds
        self._stop = threading.Event()
        self._thread: Optional[threading.Thread] = None

    def _run(self) -> None:
        while True:
            try:
                reap_stale_runs(self.runs_dir)
            except Exception:
                logger.exception("Browser janitor failed | runs=%s", self.runs_dir)
            if self._stop.wait(self.interval_seconds):
                return

    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name="browser-janitor", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=5)
        stop_all_sessions()


def is_port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex(("127.0.0.1", port)) == 0


def wait_for_port(
    port: int,
    timeout_seconds: float = 8.0,
    poll_interval_seconds: float = 0.2,
) -> bool:
    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        if is_port_open(port):
            return True
        time.sleep(poll_interval_seconds)

    return False


def find_chrome_executable() -> str:
    """
    Find Chrome executable on Windows / macOS / Linux
    """
    if sys.platform.startswith("win"):
        candidates = [
            shutil.which("chrome"),
            shutil.which("chrome.exe"),
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        ]
        for path in candidates:
            if path and os.path.exists(path):
                return path
        raise FileNotFoundError("Chrome executable not found on Windows")

    elif sys.platform.startswith("darwin"):
        path = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        if os.path.exists(path):
            return path
        raise FileNotFoundError("Chrome executable not found on macOS")

    else:
        candidates = [
            shutil.which("google-chrome"),
            shutil.which("chrome"),
            shutil.which("chromium"),
            shutil.which("chromium-browser"),
        ]
        for path in candidates:
            if path:
                return path
        raise FileNotFoundError("Chrome executable not found on Linux")


def ensure_profile_dir(chrome_profile_dir: str) -> None:
    os.makedirs(chrome_profile_dir, exist_ok=True)


def launch_chrome_with_debugging(
    width: int,
    height: int,
    DEBUG_PORT: int,
    CHROME_PROFILE_DIR: str,
    CHROME_DEV_CONSOLE: bool,
) -> subprocess.Popen:
    ensure_profile_dir(CHROME_PROFILE_DIR)

    chrome_cmd = find_chrome_executable()

    # Build base args
    args = [
        chrome_cmd,
        f"--remote-debugging-port={DEBUG_PORT}",
        f"--user-data-dir={CHROME_PROFILE_DIR}",
        f"--window-size={width},{height}",
        "--disable-blink-features=AutomationControlled",
        "--disable-infobars",
        "--no-sandbox",
        "--disable-dev-shm-usage",
    ]

    # Conditionally add DevTools flags
    if CHROME_DEV_CONSOLE:
        args += [
            "--auto-open-devtools-for-tabs",
        ]

    proc = subprocess.Popen(
        args,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    return proc


def _headless_options(
    headless_flag: str, width: int, height: int, profile_dir: Optional[str]
) -> Options:
    options = Options()
    try:
        # Point Selenium at the installed browser (e.g. Debian's /usr/bin/chromium),
        # otherwise Selenium Manager may try to download Chrome for Testing.
        options.binary_location = find_chrome_executable()
    except FileNotFoundError:
        pass
    options.add_argument(headless_flag)
    options.add_argument("--disable-gpu")
    options.add_argument(f"--window-size={width},{height}")
    if profile_dir:
        options.add_argument(f"--user-data-dir={profile_dir}")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--disable-extensions")
    options.add_argument("--disable-dev-tools")
    options.add_argument("--remote-allow-origins=*")
    return options


@overload
def get_or_attach_driver(
    width: int,
    height: int,
    DEBUG_PORT: int,
    CHROME_PROFILE_DIR: str,
    CHROME_DEV_CONSOLE: bool,
    HEADLESS_MODE: bool = ...,
    HEADLESS_USE_PROFILE: bool = ...,
    *,
    shall_include_process: Literal[True],
) -> tuple[webdriver.Chrome, subprocess.Popen | None]: ...


@overload
def get_or_attach_driver(
    width: int,
    height: int,
    DEBUG_PORT: int,
    CHROME_PROFILE_DIR: str,
    CHROME_DEV_CONSOLE: bool,
    HEADLESS_MODE: bool = ...,
    HEADLESS_USE_PROFILE: bool = ...,
    shall_include_process: Literal[False] = ...,
) -> webdriver.Chrome: ...


def get_or_attach_driver(
    width: int,
    height: int,
    DEBUG_PORT: int,
    CHROME_PROFILE_DIR: str,
    CHROME_DEV_CONSOLE: bool,
    HEADLESS_MODE: bool = False,
    HEADLESS_USE_PROFILE: bool = True,
    shall_include_process: bool = False,
) -> webdriver.Chrome | tuple[webdriver.Chrome, subprocess.Popen | None]:

    proc: Optional[subprocess.Popen] = None

    ensure_profile_dir(CHROME_PROFILE_DIR)

    # -----------------------------
    # HEADLESS MODE (no debug attach)
    # -----------------------------
    if HEADLESS_MODE:
        profile_dir = CHROME_PROFILE_DIR if HEADLESS_USE_PROFILE else None
        try:
            driver = webdriver.Chrome(
                options=_headless_options("--headless=new", width, height, profile_dir)
            )
        except Exception:
            # Some Linux builds fail with --headless=new; retry with legacy headless.
            driver = webdriver.Chrome(
                options=_headless_options("--headless", width, height, profile_dir)
            )

        if shall_include_process:
            return driver, None
        return driver

    # -----------------------------
    # NORMAL DEBUG ATTACH MODE
    # -----------------------------
    if not is_port_open(DEBUG_PORT):
        proc = launch_chrome_with_debugging(
            width, height, DEBUG_PORT, CHROME_PROFILE_DIR, CHROME_DEV_CONSOLE
        )
        if not wait_for_port(DEBUG_PORT):
            if proc and proc.poll() is None:
                proc.terminate()
            raise RuntimeError(
                f"Chrome debugging port {DEBUG_PORT} did not open in time"
            )

    options = Options()
    options.add_experimental_option("debuggerAddress", f"127.0.0.1:{DEBUG_PORT}")

    driver = webdriver.Chrome(options=options)

    if shall_include_process:
        return driver, proc
    return driver
