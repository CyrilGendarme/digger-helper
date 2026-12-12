"""
Discogs search via the REST API directly (httpx).

Matches the documented curl:
  GET https://api.discogs.com/database/search
      ?artist=Radiohead&release_title=OK+Computer&type=release&token=YOUR_TOKEN

Authentication priority (sent in the Authorization header, never in the URL,
so credentials cannot leak through error messages or logs that quote the URL):
  1. DISCOGS_TOKEN  – personal access token (simplest, 60 req/min)
  2. DISCOGS_CONSUMER_KEY + DISCOGS_CONSUMER_SECRET  (25 req/min)
  3. No auth – 25 req/min

Get a personal token at: https://www.discogs.com/settings/developers
"""

import logging
import re
from concurrent.futures import ThreadPoolExecutor
from typing import List, Optional

import httpx

from app.config import settings
from app.models.record import DiscogsResult, DiscogsTrack, PriceStats

logger = logging.getLogger(__name__)

_BASE = "https://api.discogs.com"
_HEADERS = {
    "User-Agent": "DiggerHelper/1.0 +https://github.com/CyrilGendarme/digger-helper"
}
# Max concurrent result lookups; each makes 2 requests (release detail + stats).
_MAX_LOOKUP_WORKERS = 8

# One pooled client for the process: a search makes 1 + 2×N requests to the same
# host, so reusing keep-alive connections saves a TLS handshake per request.
# httpx.Client is thread-safe; the pool is sized for the lookup workers.
_client = httpx.Client(
    base_url=_BASE,
    headers=_HEADERS,
    timeout=15,
    limits=httpx.Limits(max_connections=2 * _MAX_LOOKUP_WORKERS),
)


def has_credentials() -> bool:
    """Discogs' search needs a token (or a consumer key and secret)."""
    return bool(settings.discogs_token or (settings.discogs_consumer_key and settings.discogs_consumer_secret))


def _auth_headers() -> dict:
    """Return the best available Discogs Authorization header."""
    if settings.discogs_token:
        return {"Authorization": f"Discogs token={settings.discogs_token}"}
    if settings.discogs_consumer_key and settings.discogs_consumer_secret:
        return {
            "Authorization": (
                f"Discogs key={settings.discogs_consumer_key}, "
                f"secret={settings.discogs_consumer_secret}"
            )
        }
    return {}


def _get(path: str, params: Optional[dict] = None, timeout: float = 15) -> dict:
    """Authenticated GET against the Discogs API; raises on non-2xx."""
    resp = _client.get(path, params=params, headers=_auth_headers(), timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def _safe(val) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    return s or None


def _search_raw(params: dict, limit: int) -> list:
    """Hit /database/search and return up to `limit` result dicts."""
    query = {"type": "release", "per_page": limit, "page": 1, **params}
    return _get("/database/search", params=query).get("results", [])[:limit]


def _fetch_release(release_id: int) -> dict:
    """Fetch full release detail from /releases/{id}."""
    return _get(f"/releases/{release_id}")


def _fetch_price_stats(release_id: int) -> Optional[PriceStats]:
    """Fetch num_for_sale and lowest_price from /marketplace/stats/{id}."""
    try:
        data = _get(f"/marketplace/stats/{release_id}", params={"curr_abbr": "EUR"}, timeout=10)
    except Exception as exc:
        logger.warning("Marketplace stats unavailable for %s: %s", release_id, exc)
        return None

    num_for_sale = data.get("num_for_sale")
    lowest_raw = data.get("lowest_price")
    if isinstance(lowest_raw, dict):
        lowest = (
            float(lowest_raw["value"]) if lowest_raw.get("value") is not None else None
        )
        currency = lowest_raw.get("currency")
    elif lowest_raw is not None:
        lowest = float(lowest_raw)
        currency = None
    else:
        lowest = None
        currency = None

    if num_for_sale is None and lowest is None:
        return None

    return PriceStats(
        currency=currency,
        num_for_sale=int(num_for_sale) if num_for_sale is not None else None,
        lowest=lowest,
    )


def _parse_result(item: dict) -> Optional[DiscogsResult]:
    """Convert a search result item + full release detail into a DiscogsResult."""
    release_id = item.get("id")
    if not release_id:
        return None

    try:
        detail = _fetch_release(release_id)
    except Exception as exc:
        logger.warning("Could not fetch release %s detail: %s", release_id, exc)
        detail = item  # fall back to search result data

    # Tracklist
    tracklist = [
        DiscogsTrack(
            position=_safe(t.get("position")),
            title=t.get("title", ""),
            duration=_safe(t.get("duration")),
        )
        for t in (detail.get("tracklist") or [])
    ]

    # Label / catno
    labels = detail.get("labels") or item.get("label") or []
    if isinstance(labels, list) and labels and isinstance(labels[0], dict):
        label_name = _safe(labels[0].get("name"))
        catno_val = _safe(labels[0].get("catno"))
    elif isinstance(labels, list) and labels and isinstance(labels[0], str):
        label_name = labels[0]
        catno_val = _safe(item.get("catno"))
    else:
        label_name = None
        catno_val = _safe(item.get("catno"))

    # Format
    formats = detail.get("formats") or item.get("formats") or []
    fmt = (
        _safe(formats[0].get("name"))
        if formats and isinstance(formats[0], dict)
        else None
    )

    # Artist
    artists = detail.get("artists") or []
    if artists:
        artist_str = (
            " & ".join(
                a.get("name", "") for a in artists if isinstance(a, dict)
            ).strip()
            or None
        )
    else:
        raw_artist = item.get("artist") or item.get("artists") or None
        if isinstance(raw_artist, list):
            artist_str = " & ".join(raw_artist)
        else:
            artist_str = _safe(raw_artist)

    title = _safe(detail.get("title") or item.get("title")) or ""

    # Marketplace pricing (API only exposes num_for_sale + lowest_price)
    price_stats = _fetch_price_stats(release_id)

    return DiscogsResult(
        id=release_id,
        title=title,
        artist=artist_str,
        year=_safe(str(detail.get("year") or item.get("year") or "")),
        label=label_name,
        catno=catno_val,
        format=fmt,
        cover_image=_safe(item.get("cover_image") or item.get("thumb")),
        resource_url=f"https://www.discogs.com/release/{release_id}",
        tracklist=tracklist,
        price_stats=price_stats,
    )


def catno_variants(catno: str) -> List[str]:
    """Other common spellings of a catalog number: "TRU123" ↔ "TRU 123" ↔ "TRU-123".

    OCR often loses or invents the separator between the letter prefix and the
    number, and Discogs' catno search matches the separator literally.
    """
    m = re.fullmatch(r"\s*([A-Za-z]+)\s*[-\s]?\s*([0-9][A-Za-z0-9]*)\s*", catno)
    if not m:
        return []
    prefix, number = m.groups()
    spellings = [f"{prefix}{number}", f"{prefix} {number}", f"{prefix}-{number}"]
    original = catno.strip()
    return [v for v in spellings if v != original]


def search_releases(
    artist: Optional[str] = None,
    track: Optional[str] = None,
    album: Optional[str] = None,
    catno: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = 5,
) -> List[DiscogsResult]:
    params: dict = {}
    if artist:
        params["artist"] = artist
    if track:
        params["track"] = track
    if album:
        params["release_title"] = album
    if catno:
        params["catno"] = catno

    raw: list = []
    # ── Field-specific search ────────────────────────────────────────────────
    if params:
        raw = _search_raw(params, limit)
        logger.info("Discogs field-search returned %d results", len(raw))

        # ── Same search with the catalog number spelled differently ─────────
        if not raw and catno:
            for variant in catno_variants(catno):
                raw = _search_raw({**params, "catno": variant}, limit)
                logger.info("Discogs catno=%r returned %d results", variant, len(raw))
                if raw:
                    break

    # ── Free text: what the user typed, or the fields joined (tolerates OCR noise) ─
    if not raw:
        text = q or " ".join(p.strip() for p in [artist, album, track, catno] if p and p.strip())
        if text:
            logger.info("Discogs free-text search q=%r", text)
            raw = _search_raw({"q": text}, limit)
            logger.info("Discogs q-search returned %d results", len(raw))

    if not raw:
        return []

    # Each result needs 2 extra requests (release detail + marketplace stats);
    # fetch results concurrently instead of one after another. map() keeps order.
    with ThreadPoolExecutor(max_workers=min(len(raw), _MAX_LOOKUP_WORKERS)) as pool:
        parsed = list(pool.map(_parse_result, raw))

    return [result for result in parsed if result]
