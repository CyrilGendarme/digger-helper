import logging
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from typing import Literal, Optional, overload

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


def browser_pids_using(user_data_dir: str) -> list[int]:
    """PIDs of this user's processes started with --user-data-dir=<user_data_dir> (Linux)."""
    flag = f"--user-data-dir={user_data_dir}".encode()
    uid = os.getuid() if hasattr(os, "getuid") else None
    pids = []
    try:
        entries = os.listdir("/proc")
    except OSError:
        return []  # not Linux: nothing to find
    for entry in entries:
        if not entry.isdigit() or int(entry) == os.getpid():
            continue
        try:
            if uid is not None and os.stat(f"/proc/{entry}").st_uid != uid:
                continue
            with open(f"/proc/{entry}/cmdline", "rb") as f:
                cmdline = f.read()
        except OSError:
            continue  # exited meanwhile, or not ours
        # Chrome rewrites its command line as one space-separated string, so the
        # flag can end at a NUL, a space or the end (not at "/": run-a vs run-ab).
        start = cmdline.find(flag)
        while start != -1:
            end = start + len(flag)
            if (start == 0 or cmdline[start - 1:start] in (b"\0", b" ")) and cmdline[end:end + 1] in (b"", b"\0", b" "):
                pids.append(int(entry))
                break
            start = cmdline.find(flag, end)
    return pids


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
    if pids:
        logger.info("Stopped %d leftover browser process(es) | profile=%s", len(pids), user_data_dir)
    return len(pids)


def start_headless_chrome(width: int, height: int, runs_dir: str) -> tuple[webdriver.Chrome, str]:
    """Start headless Chrome with a fresh profile folder in `runs_dir`.

    Returns the driver and its folder; pass both to stop_headless_chrome. If
    Chrome cannot start, whatever it left running is stopped before raising.
    """
    os.makedirs(runs_dir, exist_ok=True)
    run_dir = tempfile.mkdtemp(prefix="run-", dir=runs_dir)
    try:
        for flag in ("--headless=new", "--headless"):
            try:
                return webdriver.Chrome(options=_headless_options(flag, width, height, run_dir)), run_dir
            except Exception:
                # A failed start can leave the browser running: stop it before
                # retrying (some Linux builds need the legacy headless flag).
                kill_browsers_using(run_dir)
                if flag == "--headless":
                    raise
        raise AssertionError("unreachable")
    except BaseException:
        shutil.rmtree(run_dir, ignore_errors=True)
        raise


def stop_headless_chrome(driver: Optional[webdriver.Chrome], run_dir: str) -> None:
    """Quit the driver, stop anything still using its profile, delete the folder."""
    if driver is not None:
        try:
            driver.quit()
        except Exception:
            pass
    kill_browsers_using(run_dir)
    shutil.rmtree(run_dir, ignore_errors=True)


def reap_stale_runs(runs_dir: str, older_than_seconds: float) -> None:
    """Clean up sessions a stopped backend never closed (folders older than the limit)."""
    try:
        names = os.listdir(runs_dir)
    except OSError:
        return
    cutoff = time.time() - older_than_seconds
    for name in names:
        path = os.path.join(runs_dir, name)
        try:
            if not name.startswith("run-") or os.path.getmtime(path) > cutoff:
                continue
        except OSError:
            continue
        stop_headless_chrome(None, path)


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
