import logging

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.api.deps import require_auth
from app.models.ocr import OCRResponse
from app.services.ocr_service import InvalidImageError, Kind, extract_text

router = APIRouter(prefix="/ocr", tags=["ocr"], dependencies=[Depends(require_auth)])
logger = logging.getLogger(__name__)

ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
MAX_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB


@router.post("/extract", response_model=OCRResponse)
async def extract_text_from_image(
    file: UploadFile = File(...),
    kind: Kind = Query("catno", description="catno: a catalog number; text: an album title or artist name"),
):
    logger.info("[ocr/extract] received | content_type=%s kind=%s", file.content_type, kind)

    if file.content_type not in ALLOWED_MIME:
        logger.warning("[ocr/extract] rejected | unsupported type=%s", file.content_type)
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type: {file.content_type}. Accepted: {ALLOWED_MIME}",
        )

    if file.size is not None and file.size > MAX_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Image too large (max 15 MB).")

    # Read at most one byte past the limit: enough to detect an oversized upload
    # (file.size is not always known) without buffering all of it.
    image_bytes = await file.read(MAX_SIZE_BYTES + 1)
    size_kb = len(image_bytes) / 1024
    logger.info("[ocr/extract] image read | size=%.1f KB", size_kb)

    if len(image_bytes) > MAX_SIZE_BYTES:
        logger.warning("[ocr/extract] rejected | image too large (%.1f KB)", size_kb)
        raise HTTPException(status_code=413, detail="Image too large (max 15 MB).")

    try:
        # Tesseract is CPU-bound and blocking — keep it off the event loop.
        blocks = await run_in_threadpool(extract_text, image_bytes, kind)
    except InvalidImageError as exc:
        logger.warning("[ocr/extract] rejected | %s", exc)
        raise HTTPException(status_code=400, detail="The file is not a readable image.") from exc
    except Exception as exc:
        logger.error("[ocr/extract] OCR failed | %s", exc)
        raise HTTPException(status_code=500, detail=f"OCR failed: {exc}") from exc

    # Blocks are ranked candidates (catalog number, or title / name), best first.
    raw_text = blocks[0].text if blocks else ""
    logger.info("[ocr/extract] done | candidates=%r", [b.text for b in blocks])
    return OCRResponse(blocks=blocks, raw_text=raw_text)
