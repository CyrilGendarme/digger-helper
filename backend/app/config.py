from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_SECRET_KEY = "change-me-in-production"
DEFAULT_APP_PASSCODE = "A1B2C3D4E5"


class Settings(BaseSettings):
    # extra="ignore" keeps older .env files (e.g. with retired OCR_* keys) loadable
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Server
    app_title: str = "Digger Helper API"
    debug: bool = False

    # CORS — comma-separated origins, e.g. "http://localhost:8081,exp://..."
    allowed_origins: str = "*"

    # Authentication
    app_passcode: str = DEFAULT_APP_PASSCODE  # override in .env: APP_PASSCODE=...
    secret_key: str = DEFAULT_SECRET_KEY  # override in .env: SECRET_KEY=...
    token_expire_days: int = 30

    # Discogs — use a personal access token (simpler than OAuth)
    # Get one at: https://www.discogs.com/settings/developers
    discogs_token: str = ""
    # Legacy consumer key/secret (kept for optional OAuth; token takes priority)
    discogs_consumer_key: str = ""
    discogs_consumer_secret: str = ""

    # Google / YouTube Data API v3 (optional — scraping fallback is used without it)
    youtube_api_key: str = ""

    # OCR engine: "auto" (RapidOCR when installed, else Tesseract), "rapidocr",
    # "tesseract", or "both" (all readings vote; slower).
    ocr_engine: str = "auto"
    # CPU threads per RapidOCR inference; 0 = all cores.
    ocr_threads: int = 0
    # Tesseract binary override, e.g. /usr/bin/tesseract
    tesseract_cmd: str = "tesseract"


settings = Settings()
