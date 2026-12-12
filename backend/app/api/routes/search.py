import logging
import time
from concurrent.futures import Future, ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeoutError

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import require_auth
from app.models.record import MediaLink, MediaSearchResponse
from app.services.bandcamp_service import search_bandcamp
from app.services.soundcloud_service import search_soundcloud
from app.services.youtube_service import search_youtube

router = APIRouter(prefix="/search", tags=["search"], dependencies=[Depends(require_auth)])
logger = logging.getLogger(__name__)

# Overall budget for the whole request — all services run concurrently against it.
SERVICE_TIMEOUT_SECONDS = 20
# Bandcamp trims its optional price lookups to finish this far ahead of the deadline.
BANDCAMP_BUDGET_MARGIN_SECONDS = 2

PLATFORMS = ("youtube", "soundcloud", "bandcamp")

# Shared across requests so a slow service never blocks the response: on timeout we
# return without waiting for the straggler thread, which finishes in the background.
_pool = ThreadPoolExecutor(max_workers=12, thread_name_prefix="media-search")


def _collect(name: str, future: Future, deadline: float, t0: float) -> list[MediaLink]:
    try:
        links = future.result(timeout=max(0.0, deadline - time.perf_counter()))
    except FutureTimeoutError:
        logger.error("[search/media] %s timed out after %ds", name, SERVICE_TIMEOUT_SECONDS)
        return []
    except Exception as exc:
        logger.error("[search/media] %s failed | %s", name, exc)
        return []
    logger.info(
        "[search/media] %s completed | count=%d elapsed=%.2fs",
        name,
        len(links),
        time.perf_counter() - t0,
    )
    return links


@router.get("/media", response_model=MediaSearchResponse)
def media_search(
    artist: str = Query("", description="Artist name (optional)"),
    record: str = Query(..., min_length=1, description="Record name"),
    record_ref: str | None = Query(None, min_length=1, description="Record reference"),
    limit: int = Query(2, ge=1, le=20),
    platforms: str = Query(
        ",".join(PLATFORMS), description="Comma-separated subset of: youtube, soundcloud, bandcamp"
    ),
):
    """
    Search YouTube, SoundCloud and Bandcamp concurrently and return merged results.
    Each service failure or timeout is non-fatal — partial results are returned.
    """
    wanted = {p.strip().lower() for p in platforms.split(",") if p.strip()}
    unknown = wanted - set(PLATFORMS)
    if unknown or not wanted:
        raise HTTPException(
            status_code=422,
            detail=f"platforms must be a comma-separated subset of: {', '.join(PLATFORMS)}",
        )
    artist = artist.strip()
    if artist.lower() in ("various", "various artists"):
        artist = ""

    query = " ".join(part for part in [artist, record, record_ref] if part).strip()
    logger.info("[search/media] query=%r record_ref=%r limit=%d", query, record_ref, limit)

    t0 = time.perf_counter()
    deadline = t0 + SERVICE_TIMEOUT_SECONDS
    futures: dict[str, Future] = {}
    if "youtube" in wanted:
        futures["YouTube"] = _pool.submit(search_youtube, query, limit)
    if "soundcloud" in wanted:
        futures["SoundCloud"] = _pool.submit(search_soundcloud, query, limit)
    if "bandcamp" in wanted:
        futures["Bandcamp"] = _pool.submit(
            search_bandcamp,
            record,
            artist,
            record_ref or "",
            limit,
            budget_seconds=SERVICE_TIMEOUT_SECONDS - BANDCAMP_BUDGET_MARGIN_SECONDS,
        )
    results = {name: _collect(name, fut, deadline, t0) for name, fut in futures.items()}

    # Dict order: YouTube, SoundCloud, Bandcamp.
    links = [link for found in results.values() for link in found]
    logger.info(
        "[search/media] returning %d links (%s)",
        len(links),
        " ".join(f"{name}={len(found)}" for name, found in results.items()),
    )
    return MediaSearchResponse(links=links)
