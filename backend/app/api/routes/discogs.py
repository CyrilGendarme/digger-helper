import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import require_auth
from app.models.record import DiscogsSearchResponse
from app.services.discogs_service import has_credentials, search_releases

router = APIRouter(
    prefix="/discogs", tags=["discogs"], dependencies=[Depends(require_auth)]
)
logger = logging.getLogger(__name__)


@router.get("/search", response_model=DiscogsSearchResponse)
def discogs_search(
    artist: Optional[str] = Query(None),
    track: Optional[str] = Query(None),
    album: Optional[str] = Query(None),
    catno: Optional[str] = Query(None),
    q: Optional[str] = Query(None, description="Free text: catalog number, artist, title..."),
    limit: int = Query(5, ge=1, le=20),
):
    artist, track, album, catno, q = (
        v.strip() if v and v.strip() else None for v in (artist, track, album, catno, q)
    )
    if not any([artist, track, album, catno, q]):
        raise HTTPException(
            status_code=422,
            detail="Provide at least one of: q, artist, track, album, catno.",
        )
    if not has_credentials():
        logger.error("[discogs/search] DISCOGS_TOKEN is not set in backend/.env")
        raise HTTPException(
            status_code=503,
            detail="Discogs is not configured on the server: set DISCOGS_TOKEN in backend/.env.",
        )
    logger.info(
        "[discogs/search] q=%r artist=%r track=%r album=%r catno=%r limit=%d",
        q, artist, track, album, catno, limit,
    )
    try:
        results = search_releases(
            artist=artist, track=track, album=album, catno=catno, q=q, limit=limit
        )
    except Exception as exc:
        logger.error("[discogs/search] failed | %s", exc)
        raise HTTPException(status_code=500, detail=f"Discogs error: {exc}") from exc

    logger.info("[discogs/search] returning %d results", len(results))
    return DiscogsSearchResponse(results=results, total=len(results))
