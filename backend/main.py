import logging
import threading
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api import router
from app.config import DEFAULT_APP_PASSCODE, DEFAULT_SECRET_KEY, settings
from app.services.bandcamp_service import RUNS_DIR as BROWSER_RUNS_DIR
from app.services.chrome_helpers import BrowserJanitor
from app.services.discogs_service import has_credentials as discogs_has_credentials
from app.services.ocr_service import warm_up as warm_up_ocr

# ── Logging setup ─────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.DEBUG if settings.debug else logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("digger")
# Silence noisy third-party loggers
for _noisy in (
    "httpx",
    "httpcore",
    "urllib3",
    "pytesseract",
    "selenium",
    "selenium.webdriver",
    "urllib3.connectionpool",
    "WDM",
    "webdriver_manager",
):
    logging.getLogger(_noisy).setLevel(logging.WARNING)

if settings.secret_key == DEFAULT_SECRET_KEY:
    logger.warning("SECRET_KEY is the built-in default — set it in .env before exposing the API")
if settings.app_passcode == DEFAULT_APP_PASSCODE:
    logger.warning("APP_PASSCODE is the built-in default — set it in .env before exposing the API")
if not discogs_has_credentials():
    logger.warning(
        "DISCOGS_TOKEN is not set — Discogs lookups will fail. "
        "Get a token at https://www.discogs.com/settings/developers and put it in .env"
    )

# ── App ───────────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Model loading takes a few seconds: do it now, not during the first scan.
    threading.Thread(target=warm_up_ocr, name="ocr-warm-up", daemon=True).start()
    # Stops headless browsers a previous run left behind (crash, kill -9), then
    # keeps checking every minute; on shutdown, stops this run's browsers.
    janitor = BrowserJanitor(BROWSER_RUNS_DIR)
    janitor.start()
    try:
        yield
    finally:
        janitor.stop()


app = FastAPI(title=settings.app_title, debug=settings.debug, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.allowed_origins.split(",") if o.strip()],
    # Auth is a Bearer header, not cookies, so credentialed CORS is never needed;
    # with the "*" default it would let any web origin send credentialed requests.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.monotonic()
    response = await call_next(request)
    ms = (time.monotonic() - start) * 1000
    logger.info(
        "%s %s → %d  (%.0f ms)",
        request.method,
        request.url.path + (f"?{request.url.query}" if request.url.query else ""),
        response.status_code,
        ms,
    )
    return response


app.include_router(router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}
