"""Browser clean-up: real child processes stand in for Chrome (Linux /proc)."""
import os
import subprocess
import sys
import time
from unittest.mock import MagicMock, patch

import pytest

from app.services import chrome_helpers as ch

pytestmark = pytest.mark.skipif(not os.path.isdir("/proc"), reason="needs Linux /proc")


def _fake_browser(profile: str) -> subprocess.Popen:
    """A process whose command line carries --user-data-dir=<profile>, like Chrome."""
    return subprocess.Popen(
        [sys.executable, "-c", "import time; time.sleep(60)", f"--user-data-dir={profile}"]
    )


def _wait_for(pred, timeout=5.0):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if pred():
            return True
        time.sleep(0.05)
    return False


def test_finds_and_stops_only_the_browsers_using_that_profile(tmp_path):
    mine, other = str(tmp_path / "run-a"), str(tmp_path / "run-b")
    a, b = _fake_browser(mine), _fake_browser(other)
    try:
        assert _wait_for(lambda: ch.browser_pids_using(mine) == [a.pid])
        assert ch.kill_browsers_using(mine) == 1
        assert a.wait(timeout=5) is not None
        assert b.poll() is None  # another session's browser is left alone
    finally:
        for p in (a, b):
            p.kill()
            p.wait()


def test_stop_quits_kills_leftovers_and_deletes_the_profile(tmp_path):
    run_dir = tmp_path / "run-x"
    run_dir.mkdir()
    proc = _fake_browser(str(run_dir))
    driver = MagicMock()
    try:
        assert _wait_for(lambda: ch.browser_pids_using(str(run_dir)))
        ch.stop_headless_chrome(driver, str(run_dir))
        driver.quit.assert_called_once()
        assert proc.wait(timeout=5) is not None
        assert not run_dir.exists()
    finally:
        proc.kill()
        proc.wait()


def test_failed_start_stops_the_browser_it_left_running(tmp_path):
    """Chrome started, chromedriver gave up: nothing may be left behind."""
    started = []

    def chrome_that_hangs(options):
        profile = next(a.split("=", 1)[1] for a in options.arguments if a.startswith("--user-data-dir="))
        started.append(_fake_browser(profile))
        raise RuntimeError("DevToolsActivePort file doesn't exist")

    with patch.object(ch.webdriver, "Chrome", side_effect=chrome_that_hangs), \
         patch.object(ch, "find_chrome_executable", return_value="/usr/bin/chromium"):
        with pytest.raises(RuntimeError):
            ch.start_headless_chrome(800, 600, str(tmp_path))
    try:
        assert len(started) == 2  # --headless=new, then legacy --headless
        assert all(p.wait(timeout=5) is not None for p in started)
        assert os.listdir(tmp_path) == []  # profile folder removed
    finally:
        for p in started:
            p.kill()
            p.wait()


def test_reap_cleans_only_old_runs(tmp_path):
    old, fresh = tmp_path / "run-old", tmp_path / "run-new"
    old.mkdir()
    fresh.mkdir()
    os.utime(old, (time.time() - 1000, time.time() - 1000))
    proc = _fake_browser(str(old))
    try:
        assert _wait_for(lambda: ch.browser_pids_using(str(old)))
        ch.reap_stale_runs(str(tmp_path), older_than_seconds=300)
        assert proc.wait(timeout=5) is not None
        assert not old.exists()
        assert fresh.exists()
    finally:
        proc.kill()
        proc.wait()


def test_refused_signal_falls_back_to_stopping_the_snap_scope(tmp_path):
    """Snap Chromium refuses signals from confined senders (e.g. under VS Code)."""
    profile = str(tmp_path / "run-s")
    pids = [[4242], [4242], []]
    with patch.object(ch, "browser_pids_using", side_effect=lambda _d: pids.pop(0) if pids else []), \
         patch.object(ch.os, "kill", side_effect=PermissionError), \
         patch.object(ch, "_snap_scope", return_value="snap.chromium.chromium-1.scope"), \
         patch.object(ch.shutil, "which", return_value="/usr/bin/systemctl"), \
         patch.object(ch.subprocess, "run") as run:
        assert ch.kill_browsers_using(profile, grace_seconds=0.2) == 1
    assert run.call_args.args[0] == ["systemctl", "--user", "stop", "snap.chromium.chromium-1.scope"]


def test_flag_must_end_at_a_separator(tmp_path):
    """Chrome rewrites argv as one space-separated string; run-a must not match run-ab."""
    proc = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)",
                             f"--user-data-dir={tmp_path}/run-ab --headless"])
    try:
        assert _wait_for(lambda: ch.browser_pids_using(f"{tmp_path}/run-ab") == [proc.pid])
        assert ch.browser_pids_using(f"{tmp_path}/run-a") == []
    finally:
        proc.kill()
        proc.wait()


# ── Safeguards: guarded sessions, slot limit, reaper, shutdown ────────────────

def _chrome_spawning(started):
    """webdriver.Chrome stand-in: starts a fake browser on the profile, returns a mock driver."""
    def chrome(options):
        profile = next(a.split("=", 1)[1] for a in options.arguments if a.startswith("--user-data-dir="))
        started.append(_fake_browser(profile))
        driver = MagicMock()
        driver.service.process.pid = started[-1].pid  # stands in for chromedriver too
        return driver
    return chrome


@pytest.fixture
def chrome(tmp_path):
    started: list[subprocess.Popen] = []
    with patch.object(ch.webdriver, "Chrome", side_effect=_chrome_spawning(started)), \
         patch.object(ch, "find_chrome_executable", return_value="/usr/bin/chromium"):
        yield started
    for p in started:
        p.kill()
        p.wait()


def _owner_token_of_dead_process() -> str:
    proc = subprocess.Popen([sys.executable, "-c", "pass"])
    token = ch._process_token(proc.pid)
    proc.wait()
    return token or f"{proc.pid}:0"


def test_session_is_stopped_when_the_block_raises(tmp_path, chrome):
    with pytest.raises(ValueError):
        with ch.headless_chrome(800, 600, str(tmp_path)) as driver:
            assert ch._active  # registered while open
            raise ValueError("scrape failed")
    driver.quit.assert_called_once()
    assert chrome[0].wait(timeout=5) is not None
    assert os.listdir(tmp_path) == []
    assert ch._active == {}


def test_page_loads_and_scripts_time_out(tmp_path, chrome):
    with ch.headless_chrome(800, 600, str(tmp_path)) as driver:
        driver.set_page_load_timeout.assert_called_once_with(ch.PAGE_LOAD_TIMEOUT_SECONDS)
        driver.set_script_timeout.assert_called_once_with(ch.SCRIPT_TIMEOUT_SECONDS)


def test_no_free_slot_raises_browser_unavailable(tmp_path, chrome):
    held = [ch._slots.acquire(timeout=1) for _ in range(ch.MAX_SESSIONS)]
    try:
        assert all(held)
        with pytest.raises(ch.BrowserUnavailable):
            with ch.headless_chrome(800, 600, str(tmp_path), slot_wait_seconds=0.1):
                pass
        assert chrome == []  # no browser was started
    finally:
        for _ in held:
            ch._slots.release()


def test_reaper_stops_sessions_of_a_dead_backend_even_if_recent(tmp_path):
    run = tmp_path / "run-dead"
    run.mkdir()
    (run / ch.OWNER_FILE).write_text(f"backend {_owner_token_of_dead_process()}\n")
    proc = _fake_browser(str(run))
    try:
        assert _wait_for(lambda: ch.browser_pids_using(str(run)))
        assert ch.reap_stale_runs(str(tmp_path)) == 1
        assert proc.wait(timeout=5) is not None
        assert not run.exists()
    finally:
        proc.kill()
        proc.wait()


def test_reaper_leaves_recent_sessions_of_a_live_backend(tmp_path):
    other_backend = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    run = tmp_path / "run-live"
    run.mkdir()
    try:
        assert _wait_for(lambda: ch._process_token(other_backend.pid) is not None)
        (run / ch.OWNER_FILE).write_text(f"backend {ch._process_token(other_backend.pid)}\n")
        assert ch.reap_stale_runs(str(tmp_path)) == 0
        assert run.exists()
    finally:
        other_backend.kill()
        other_backend.wait()


def test_reaper_stops_browsers_whose_folder_was_deleted(tmp_path):
    proc = _fake_browser(str(tmp_path / "run-gone"))  # folder never existed
    try:
        assert _wait_for(lambda: ch.browser_pids_using(str(tmp_path / "run-gone")))
        assert ch.reap_stale_runs(str(tmp_path)) == 1
        assert proc.wait(timeout=5) is not None
    finally:
        proc.kill()
        proc.wait()


def test_reaper_never_touches_sessions_open_in_this_process(tmp_path, chrome):
    with ch.headless_chrome(800, 600, str(tmp_path)):
        os.utime(chrome[0].args[-1].split("=", 1)[1], (0, 0))  # looks ancient
        assert ch.reap_stale_runs(str(tmp_path)) == 0
        assert chrome[0].poll() is None


def test_browser_that_survives_keeps_its_folder_for_a_retry(tmp_path):
    run = tmp_path / "run-stubborn"
    run.mkdir()
    proc = _fake_browser(str(run))
    try:
        assert _wait_for(lambda: ch.browser_pids_using(str(run)))
        with patch.object(ch, "kill_browsers_using", return_value=1):  # kill has no effect
            assert ch.stop_headless_chrome(None, str(run)) is False
        assert run.exists()
        assert ch.reap_stale_runs(str(tmp_path), older_than_seconds=0) == 1  # next pass gets it
        assert proc.wait(timeout=5) is not None
    finally:
        proc.kill()
        proc.wait()


def test_stop_all_sessions_stops_open_sessions(tmp_path, chrome):
    driver, run_dir = ch.start_headless_chrome(800, 600, str(tmp_path))
    ch.stop_all_sessions()
    driver.quit.assert_called_once()
    assert chrome[0].wait(timeout=5) is not None
    assert not os.path.exists(run_dir)
    assert ch._active == {}


def test_janitor_reaps_on_start_and_stops_sessions_on_stop(tmp_path):
    with patch.object(ch, "reap_stale_runs") as reap, \
         patch.object(ch, "stop_all_sessions") as stop_all:
        janitor = ch.BrowserJanitor(str(tmp_path), interval_seconds=60)
        janitor.start()
        assert _wait_for(lambda: reap.called)
        janitor.stop()
    reap.assert_called_with(str(tmp_path))
    stop_all.assert_called_once()
    assert not janitor._thread.is_alive()
