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
