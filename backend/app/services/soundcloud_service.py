"""
SoundCloud track search via soundcloud-v2 (scraper, no OAuth for basic search).

Creating a client without a client_id makes the library scrape soundcloud.com and
its JS bundles to find one: several large downloads. The id is cached for the
process and refreshed once when a search fails with it (SoundCloud rotates ids).
"""

import logging
import threading
from itertools import islice
from typing import Any, List, Optional

from soundcloud import SoundCloud

from app.models.record import MediaLink, Platform

logger = logging.getLogger(__name__)

_client_id: Optional[str] = None
_client_id_lock = threading.Lock()


def _get_client_id(refresh: bool = False) -> str:
    global _client_id
    with _client_id_lock:
        if refresh or not _client_id:
            logger.info("SoundCloud client_id %s", "refresh" if refresh else "fetch")
            _client_id = SoundCloud.generate_client_id()
        return _client_id


def _reset_client_id() -> None:
    """Forget the cached client_id (used by tests)."""
    global _client_id
    with _client_id_lock:
        _client_id = None


def _format_duration(raw_ms: Any) -> Optional[str]:
    """SoundCloud durations are in milliseconds → 'm:ss'."""
    if not raw_ms:
        return None
    m, s = divmod(int(raw_ms) // 1000, 60)
    return f"{m}:{s:02d}"


def _fetch_tracks(query: str, limit: int, client_id: str) -> list:
    # search_tracks is a lazy, paginating generator: consume it here so request
    # errors surface inside the caller's retry block.
    return list(islice(SoundCloud(client_id=client_id).search_tracks(query), limit))


def search_soundcloud(query: str, limit: int = 3) -> List[MediaLink]:
    logger.info("SoundCloud search | query=%r limit=%d", query, limit)
    had_cached_id = _client_id is not None
    try:
        tracks = _fetch_tracks(query, limit, _get_client_id())
    except Exception as exc:
        if not had_cached_id:
            raise
        logger.warning("SoundCloud search failed with cached client_id, retrying | %s", exc)
        tracks = _fetch_tracks(query, limit, _get_client_id(refresh=True))

    links: List[MediaLink] = []
    for track in tracks:
        user = getattr(track, "user", None)
        links.append(
            MediaLink(
                platform=Platform.soundcloud,
                title=getattr(track, "title", "") or "",
                url=getattr(track, "permalink_url", None) or "",
                thumbnail=getattr(track, "artwork_url", None),
                duration=_format_duration(getattr(track, "duration", None)),
                channel=getattr(user, "username", None) if user is not None else None,
            )
        )

    logger.info("SoundCloud search | found %d tracks", len(links))
    return links
