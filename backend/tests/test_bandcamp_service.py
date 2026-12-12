"""
Unit tests for bandcamp_service.
Selenium driver is mocked — no browser is launched.
"""
from unittest.mock import MagicMock, patch

from app.services import bandcamp_service
from app.services.bandcamp_service import (
    add_bandcamp_record_price,
    clean_record_list_result,
    search_bandcamp,
)

# ── clean_record_list_result ──────────────────────────────────────────────────

class TestCleanRecordListResult:
    def _items(self):
        return [
            {"title": "Mango", "artist": "Quantic", "href": "https://a.com", "price": ""},
            {"title": "Archipelago", "artist": "Quantic", "href": "https://b.com", "price": ""},
            {"title": "Mango", "artist": "Other Artist", "href": "https://c.com", "price": ""},
        ]

    def test_artist_exact_match_filters(self):
        results = clean_record_list_result(self._items(), artist="Quantic")
        assert len(results) == 2
        assert all(r["artist"] == "Quantic" for r in results)

    def test_artist_match_is_case_insensitive(self):
        results = clean_record_list_result(self._items(), artist="quantic")
        assert len(results) == 2

    def test_name_substring_match_filters(self):
        results = clean_record_list_result(self._items(), name="mango")
        assert len(results) == 2
        assert all("mango" in r["title"].lower() for r in results)

    def test_artist_and_name_combined_narrows_results(self):
        results = clean_record_list_result(self._items(), name="mango", artist="Quantic")
        assert len(results) == 1
        assert results[0]["artist"] == "Quantic"
        assert results[0]["title"] == "Mango"

    def test_unmatched_artist_falls_back_to_all_items(self):
        """No artist match → returns full input list unchanged."""
        results = clean_record_list_result(self._items(), artist="Unknown")
        assert len(results) == 3

    def test_unmatched_name_on_artist_filtered_set_falls_back_to_artist_set(self):
        """
        artist matches 2 items but name matches none of them →
        fall back to the artist-filtered set (not the full list).
        """
        results = clean_record_list_result(self._items(), name="nonexistent", artist="Quantic")
        assert len(results) == 2
        assert all(r["artist"] == "Quantic" for r in results)

    def test_no_filters_returns_all(self):
        results = clean_record_list_result(self._items())
        assert len(results) == 3

    def test_empty_input_returns_empty(self):
        assert clean_record_list_result([], name="anything", artist="anyone") == []


# ── search_bandcamp ───────────────────────────────────────────────────────────

def _raw_items(n=1):
    return [
        {
            "title": f"Album {i}",
            "artist": "Quantic",
            "href": f"https://quantic.bandcamp.com/album/{i}",
            "price": "€8.00",
        }
        for i in range(n)
    ]


class TestSearchBandcamp:
    def _patch_all(self, raw=None, price_fn=None):
        """Return a context-manager stack that mocks driver + info helpers."""
        raw = raw if raw is not None else _raw_items()
        if price_fn is None:
            price_fn = lambda d, items, **_: items  # noqa: E731  (no-op, price already set)

        return (
            patch("app.services.bandcamp_service._start_driver",
                  return_value=(MagicMock(), "no-such-run-dir")),
            patch("app.services.bandcamp_service.get_bandcamp_info", return_value=raw),
            patch("app.services.bandcamp_service.add_bandcamp_record_price",
                  side_effect=price_fn),
        )

    def test_returns_media_links_with_correct_fields(self):
        p1, p2, p3 = self._patch_all()
        with p1, p2, p3:
            links = search_bandcamp("Quantic - Mango", limit=5)

        assert len(links) == 1
        assert links[0].platform == "bandcamp"
        assert links[0].url == "https://quantic.bandcamp.com/album/0"
        assert links[0].channel == "Quantic"

    def test_price_field_from_raw_item(self):
        raw = [{"title": "Mango", "artist": "Quantic",
                "href": "https://q.bandcamp.com/mango", "price": "€8.00"}]
        p1, p2, p3 = self._patch_all(raw=raw)
        with p1, p2, p3:
            links = search_bandcamp("Quantic")

        assert links[0].price == "€8.00"

    def test_empty_price_becomes_none(self):
        raw = [{"title": "Mango", "artist": "Quantic",
                "href": "https://q.bandcamp.com/mango", "price": ""}]
        p1, p2, p3 = self._patch_all(raw=raw)
        with p1, p2, p3:
            links = search_bandcamp("Quantic")

        assert links[0].price is None

    def test_name_artist_and_ref_forwarded_to_scraper(self):
        captured = {}

        def fake_info(driver, name="", artist="", record_ref=""):
            captured.update(name=name, artist=artist, record_ref=record_ref)
            return []

        with patch("app.services.bandcamp_service._start_driver",
                   return_value=(MagicMock(), "no-such-run-dir")), \
             patch("app.services.bandcamp_service.get_bandcamp_info",
                   side_effect=fake_info), \
             patch("app.services.bandcamp_service.add_bandcamp_record_price",
                   side_effect=lambda d, items, **_: items):
            search_bandcamp("Mango", "Quantic", "TRU123")

        assert captured == {"name": "Mango", "artist": "Quantic", "record_ref": "TRU123"}

    def test_browser_is_stopped_and_its_profile_cleaned_up(self):
        mock_driver = MagicMock()
        with patch("app.services.bandcamp_service._start_driver",
                   return_value=(mock_driver, "/runs/run-1")), \
             patch("app.services.bandcamp_service.get_bandcamp_info", return_value=[]), \
             patch("app.services.bandcamp_service.stop_headless_chrome") as stop:
            search_bandcamp("Mango", "Quantic")

        stop.assert_called_once_with(mock_driver, "/runs/run-1")

    def test_each_search_gets_a_fresh_profile_and_reaps_stale_ones(self):
        with patch("app.services.bandcamp_service.start_headless_chrome",
                   return_value=(MagicMock(), "/runs/run-1")) as start, \
             patch("app.services.bandcamp_service.reap_stale_runs") as reap, \
             patch("app.services.bandcamp_service.stop_headless_chrome"), \
             patch("app.services.bandcamp_service.get_bandcamp_info", return_value=[]):
            search_bandcamp("Mango")

        assert start.call_args.kwargs["runs_dir"] == bandcamp_service.RUNS_DIR
        reap.assert_called_once_with(bandcamp_service.RUNS_DIR, bandcamp_service.STALE_RUN_SECONDS)

    def test_by_prefix_stripped_from_artist(self):
        """Bandcamp subhead starts with 'by' — it must be stripped before building links."""
        raw = [{"title": "Mango", "artist": "by Quantic",
                "href": "https://q.bandcamp.com/mango", "price": ""}]
        p1, p2, p3 = self._patch_all(raw=raw)
        with p1, p2, p3:
            links = search_bandcamp("Quantic Mango")

        assert links[0].channel == "Quantic"
        assert "by" not in links[0].title

    def test_limit_respected(self):
        p1, p2, p3 = self._patch_all(raw=_raw_items(10))
        with p1, p2, p3:
            links = search_bandcamp("Quantic", limit=3)

        assert len(links) == 3

    def test_driver_quit_on_success(self):
        mock_driver = MagicMock()
        with patch("app.services.bandcamp_service._start_driver",
                   return_value=(mock_driver, "no-such-run-dir")), \
             patch("app.services.bandcamp_service.get_bandcamp_info", return_value=[]), \
             patch("app.services.bandcamp_service.add_bandcamp_record_price",
                   side_effect=lambda d, items, **_: items):
            search_bandcamp("test")

        mock_driver.quit.assert_called_once()

    def test_driver_quit_on_exception(self):
        """quit() must be called in the finally block even when scraping fails."""
        mock_driver = MagicMock()
        with patch("app.services.bandcamp_service._start_driver",
                   return_value=(mock_driver, "no-such-run-dir")), \
             patch("app.services.bandcamp_service.get_bandcamp_info",
                   side_effect=Exception("scrape failed")):
            links = search_bandcamp("test")

        assert links == []
        mock_driver.quit.assert_called_once()

    def test_exception_during_driver_creation_returns_empty(self):
        with patch("app.services.bandcamp_service._start_driver",
                   side_effect=Exception("Chrome not found")):
            links = search_bandcamp("test")

        assert links == []


# ── add_bandcamp_record_price ─────────────────────────────────────────────────

class TestAddBandcampRecordPrice:
    def _driver(self):
        driver = MagicMock()
        return driver

    def test_prices_filled_without_deadline(self):
        driver = self._driver()
        with patch("app.services.bandcamp_service.WebDriverWait") as wait, \
             patch("app.services.bandcamp_service.time.sleep"):
            wait.return_value.until.return_value.find_element.return_value.text = " €8 "
            items = add_bandcamp_record_price(driver, _raw_items(3))

        assert [i["price"] for i in items] == ["€8", "€8", "€8"]
        assert driver.get.call_count == 3

    def test_no_sleep_before_first_lookup(self):
        with patch("app.services.bandcamp_service.WebDriverWait"), \
             patch("app.services.bandcamp_service.time.sleep") as sleep:
            add_bandcamp_record_price(self._driver(), _raw_items(2))

        assert sleep.call_count == 1

    def test_expired_deadline_skips_all_lookups(self):
        driver = self._driver()
        items = [dict(i, price="") for i in _raw_items(3)]
        with patch("app.services.bandcamp_service.time.monotonic", return_value=100.0):
            result = add_bandcamp_record_price(driver, items, deadline=101.0)

        driver.get.assert_not_called()
        assert len(result) == 3
        assert all(i["price"] == "" for i in result)

    def test_deadline_stops_midway(self):
        """Enough budget for the first page only; later items keep no price."""
        driver = self._driver()
        items = [dict(i, price="") for i in _raw_items(3)]
        clock = iter([100.0, 105.0])  # second check: 5s left minus 2s delay < 4s min
        with patch("app.services.bandcamp_service.time.monotonic", side_effect=lambda: next(clock)), \
             patch("app.services.bandcamp_service.time.sleep"), \
             patch("app.services.bandcamp_service.WebDriverWait") as wait:
            wait.return_value.until.return_value.find_element.return_value.text = "€5"
            result = add_bandcamp_record_price(driver, items, deadline=110.0)

        assert driver.get.call_count == 1
        assert [i["price"] for i in result] == ["€5", "", ""]

    def test_search_passes_deadline_from_budget(self):
        captured = {}

        def fake_price(driver, items, deadline=None):
            captured["deadline"] = deadline
            return items

        with patch("app.services.bandcamp_service._start_driver",
                   return_value=(MagicMock(), "no-such-run-dir")), \
             patch("app.services.bandcamp_service.get_bandcamp_info", return_value=_raw_items(1)), \
             patch("app.services.bandcamp_service.add_bandcamp_record_price",
                   side_effect=fake_price), \
             patch("app.services.bandcamp_service.time.monotonic", return_value=50.0):
            search_bandcamp("Mango", "Quantic", budget_seconds=18)

        assert captured["deadline"] == 68.0
