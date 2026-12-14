# Digger Helper

A mobile app for vinyl diggers. Point the phone at a sleeve or label: the app reads the catalog
number (or the title and artist) and shows the Discogs release (tracklist, label, format, market
price) plus listening links from YouTube, SoundCloud and Bandcamp, with a built-in player.

**Flow:** shutter → results. The reading lands in an editable search box, other readings are
one-tap suggestions, and "Type it" searches by hand. **Title + artist** mode (switch under the
camera) shoots the title, then the artist; if Discogs has nothing, YouTube is searched alone.

**OCR** runs on the backend, no cloud service: [RapidOCR](https://github.com/RapidAI/RapidOCR)
(PaddleOCR models on CPU) reads several image variants that vote; it handles stylised type, busy
backgrounds, tilted or sideways photos and multi-line titles. Tesseract is the fallback.

```
backend/        FastAPI: OCR, Discogs, YouTube, SoundCloud, Bandcamp (Selenium)   · pytest
mobile/         Expo / React Native, TypeScript, Redux Toolkit                    · Jest
  store/        store listing, privacy policy, review notes, graphics
  DEPLOY.md     full store release guide
deploy/linux/   install.sh + systemd services for 24/7 hosting
scripts/        dev.sh (run everything), setup.sh (install dependencies)
```

## Run locally

**Backend**, with Docker:

```bash
cp backend/.env.example backend/.env   # set DISCOGS_TOKEN, APP_PASSCODE, SECRET_KEY (see Configuration)
docker compose up --build              # API on http://localhost:8000
```

or without Docker:

```bash
sudo apt-get install -y libgl1 libglib2.0-0 tesseract-ocr tesseract-ocr-eng
cd backend && python -m venv .venv && source .venv/bin/activate   # Windows: .\.venv\Scripts\activate
pip install -r requirements.txt && cp .env.example .env            # then edit .env
uvicorn main:app --reload
```

**Mobile:**

```bash
cd mobile && npm install --legacy-peer-deps
npx expo start --tunnel      # or: npx expo start  (phone on the same network)
```

Scan the QR code with **Expo Go**. No API URL needed: the Expo dev server forwards `/api/*` to the
backend on the same machine (`mobile/metro.config.js`). Backend not on `127.0.0.1:8000`? Set
`DIGGER_BACKEND_URL` in `mobile/.env`.

**Everything in one command** (creates the venv and `backend/.env` if missing, picks free ports,
Ctrl-C stops both):

```bash
scripts/dev.sh        # Expo tunnel: phone anywhere
scripts/dev.sh lan    # phone on the same network
```

**VS Code:** Run and Debug › **Run: backend + app (tunnel)** (or LAN) › F5. The first run installs
everything; the backend runs under the debugger on port 18765. Terminal › Run Task has the tests and
the deploy commands below.

## Host on a Linux server (24/7, for Expo Go)

```bash
git clone https://github.com/CyrilGendarme/digger-helper.git && cd digger-helper
deploy/linux/install.sh                                     # phone anywhere: API through the Expo tunnel
deploy/linux/install.sh --api-mode lan                      # phone on the same network
deploy/linux/install.sh --api-mode cloudflare               # API through a Cloudflare quick tunnel
deploy/linux/install.sh --api-url https://api.example.com   # your own domain / reverse proxy
```

Run as your normal user (uses `sudo` where needed); needs Python 3.11+, Node.js 22.13+ and systemd.
It installs the dependencies (Tesseract included on Debian/Ubuntu), creates `backend/.env` with a
random `SECRET_KEY` and `APP_PASSCODE` (printed at the end), and prints the Expo Go link and QR code
(`qrencode` needed for the QR). The default mode needs only outgoing connections; busy ports move to
the next free one; a watchdog restarts Expo if its link stops answering.

| `digger-helper …` | |
|---|---|
| `url` / `status` | Expo Go link and backend URL / service status |
| `logs [backend\|expo]` | follow the logs |
| `restart` | restart both services (after editing a config file) |
| `update` | `git pull`, reinstall dependencies, restart |
| `uninstall` | remove the services (code and config kept) |

Settings: `deploy/linux/config.env` (API mode, ports, `EXPO_HOST=tunnel|lan`) and `backend/.env`.
With `--api-mode cloudflare` the URL changes on each tunnel restart; reopen the app in Expo Go.

## Publish on Google Play and the App Store

Builds are made in the cloud with [EAS](https://docs.expo.dev/eas/) (no Mac needed). Details:
[mobile/DEPLOY.md](mobile/DEPLOY.md). `mobile/app.config.ts` has three variants, which can be
installed side by side:

| EAS profile | For | Backend |
|---|---|---|
| `development` | Expo Go / dev client (`…diggerhelper.dev`) | via the Expo dev server |
| `preview` | test builds installed from a link (`…diggerhelper.preview`) | `EXPO_PUBLIC_API_URL` |
| `production` | the stores (`…diggerhelper`) | `EXPO_PUBLIC_API_URL` |

Preview and store builds call the backend directly, so it must be online at a **stable `https://`
address** (VPS + reverse proxy, or a Cloudflare named tunnel), fixed at build time.

**One-time setup:**
1. Accounts: [Expo](https://expo.dev/signup) (free), [Apple Developer](https://developer.apple.com/programs/)
   (99 USD/year), [Google Play Console](https://play.google.com/console/signup) (25 USD once).
2. Check `APP_ID` in `mobile/app.config.ts` (`io.github.cyrilgendarme.diggerhelper`): permanent after the first upload.
3. Link to EAS and set the backend address:
   ```bash
   npm install -g eas-cli && cd mobile && eas login
   eas init     # paste the project id into EAS_PROJECT_ID in app.config.ts
   eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://api.your-domain/api/v1 --visibility plaintext
   eas env:create --environment preview    --name EXPO_PUBLIC_API_URL --value https://api.your-domain/api/v1 --visibility plaintext
   ```
4. Create the app in App Store Connect and Play Console; upload the first Android `.aab` by hand.
5. `eas credentials`: let EAS keep the signing keys; add an App Store Connect API key and a Google
   service account key for submitting (never in git: `mobile/secrets/` is ignored).
6. Fill the **[to fill]** items in [mobile/store/](mobile/store/) and publish the privacy policy.

**Commands** (from `mobile/`):

| | |
|---|---|
| `npm run build:preview` | test builds with an install link (iPhones: `eas device:create` first) |
| `npm run build:dev` | development build, for native debugging |
| `npm run release` | store builds for both platforms, then submit |
| `npm run submit:android` / `submit:ios` | resubmit the latest store build |

**Release a version:** raise `version` in `app.config.ts` (build numbers are automatic), run
`npm run release` (or GitHub › Actions › Mobile CI › Run workflow, with the `EXPO_TOKEN` secret and
a `store` environment), then promote the draft from Play's internal track and submit the TestFlight
build for review. Before submitting, check the production backend and the reviewer passcode in
`mobile/store/review-notes.md`.

New personal Google Play accounts need a closed test (currently 12 testers, 14 days) before going
public, and a passcode-only app may be refused a public App Store listing: TestFlight and Play closed
testing suit a personal tool.

## Configuration

`backend/.env`:

| Variable | |
|---|---|
| `DISCOGS_TOKEN` | **required**, from [discogs.com/settings/developers](https://www.discogs.com/settings/developers) (or `DISCOGS_CONSUMER_KEY` + `_SECRET`) |
| `APP_PASSCODE` | **required**, exactly 10 letters or digits, typed on the app's lock screen |
| `SECRET_KEY` | **required**, JWT key: `openssl rand -hex 32` |
| `YOUTUBE_API_KEY` | optional, [YouTube Data API v3](https://console.cloud.google.com/); scraping without it |
| `ALLOWED_ORIGINS` | optional CORS origins (default `http://localhost:8081,exp://localhost:8081`) |
| `OCR_ENGINE` / `OCR_THREADS` | `auto` (default), `rapidocr`, `tesseract`, `both` / CPU threads, `0` = all |
| `TESSERACT_CMD` | path to `tesseract` if not on `PATH` |

Mobile: `mobile/.env` takes `DIGGER_BACKEND_URL` (dev proxy target) and `EXPO_PUBLIC_API_URL`
(leave unset in development). EAS builds use `APP_VARIANT` (set per profile), `EXPO_PUBLIC_API_URL`
(required for preview/production, https), and optionally `APP_ID` and `EAS_PROJECT_ID`.

## Tests

```bash
cd backend && pytest tests/      # 191 tests (Windows: .\.venv\Scripts\pytest.exe tests\)
cd mobile && npm test            # 140 tests
```

UI palette and fonts come from [tk-ui-kit](https://github.com/CyrilGendarme/tk-ui-kit-popuri)
(`mobile/src/theme.ts`; Staatliches and DM Sans, SIL OFL).
