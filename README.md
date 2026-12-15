# Digger Helper

A mobile app for vinyl diggers. Point the phone at a sleeve or label: the app reads the catalog
number (or the title and artist) and shows the Discogs release (tracklist, label, format, market
price) plus listening links from YouTube, SoundCloud and Bandcamp, with a built-in player.

**Flow:** shutter → results. The reading lands in an editable search box, other readings are
one-tap suggestions, and "Type it" searches by hand. **Title + artist** mode (switch under the
camera) shoots the title, then the artist; if Discogs has nothing, YouTube is searched alone.

**Standalone:** everything runs on the phone, no server.
- **OCR:** Google ML Kit, on-device and offline. The ranking (line assembly, lookalike fixes,
  scoring, sideways detection) is in `mobile/src/ocr/reading.ts`.
- **Discogs:** called directly with your token.
- **YouTube:** results via the YouTube Data API when you add a key, otherwise a link to YouTube's
  search.
- **SoundCloud and Bandcamp:** links to their search pages, opened in the browser. Neither has an
  open search API, and Bandcamp blocks automated requests.

Keys are entered in the app (gear icon on the camera screen), typed or scanned from the computer
screen or a QR code, and kept in the phone's secure storage.
Bottom left of the camera: language, day / night theme, high contrast, and credits with more apps.

**Ads:** an AdMob banner under the camera, from `@mps/mobile-ads` in the
[multiplatform-payment-systems](https://github.com/CyrilGendarme/multiplatform-payment-systems)
submodule. Consent form at first launch in the EU/UK; test ads outside production builds.

```
mobile/         the app: Expo / React Native, TypeScript, Redux Toolkit           · Jest
  src/ocr/      OCR ranking (parity-tested against the former Python server's)
  src/services/ Discogs, YouTube, ML Kit, settings, preferences, updates, ad units
  src/i18n/     texts: locales/en.ts (reference) and one file per language
  vendor/       git submodules: multiplatform-payment-systems (@mps/mobile-ads),
                mobile-app-multiplatform-compliance (store rules)
  store/        store listing, privacy policy, review notes, graphics
  DEPLOY.md     full store release guide
scripts/        setup.sh: dependencies, mobile/.env with your development keys
```

## Run locally

```bash
git clone --recurse-submodules https://github.com/CyrilGendarme/digger-helper.git
scripts/setup.sh                          # submodule, npm packages, mobile/.env
cd mobile && npx expo start --tunnel      # or without --tunnel on the same network
```

- **Expo Go** runs everything except text reading and ads (native code): type the reference.
- **Development build**, to scan: `npm run build:dev` (EAS) or `npx expo run:android` /
  `run:ios` (local SDK), install it once, then `npx expo start --dev-client`.
- **VS Code** › Run and Debug has the same: Build (dev client), App (dev client / Expo Go), tests.

**Keys in development:** `mobile/.env` (`EXPO_PUBLIC_DISCOGS_TOKEN`, optional
`EXPO_PUBLIC_YOUTUBE_API_KEY`), filled by `scripts/setup.sh` from the root `.env`. Release builds
never contain them: users paste their own keys in Settings.

## Publish

Cloud builds with [EAS](https://docs.expo.dev/eas/), no Mac needed. Full guide:
[mobile/DEPLOY.md](mobile/DEPLOY.md).

| EAS profile | For | App id |
|---|---|---|
| `development` | dev client, with scanning | `…diggerhelper.dev` |
| `preview` | test builds from an install link | `…diggerhelper.preview` |
| `production` | the stores | `…diggerhelper` |

`npm run build:dev`, `build:preview`, `release` (store build + submit), `submit:android` / `submit:ios`.

**Other Android stores** (Samsung, Huawei, Xiaomi, vivo, Tencent, HONOR, ONE store, PhonePe /
Indus; Aptoide copies Play): one APK per store, built to its rules by
[mobile-app-multiplatform-compliance](https://github.com/CyrilGendarme/mobile-app-multiplatform-compliance)
(submodule in `mobile/vendor/`). Check, build, then upload by hand: see
[DEPLOY.md › Other Android stores](mobile/DEPLOY.md#other-android-stores).

**Once:** Expo, Apple Developer and Play Console accounts; `eas init` (project id into
`EAS_PROJECT_ID` in `app.config.ts`); `eas credentials`; fill [mobile/store/](mobile/store/);
first release by hand (first Android `.aab` uploaded manually, first iOS version submitted for
review in App Store Connect).

**Then every push on `main` reaches users:**
- JavaScript change: published over the air; the app shows "Restart".
- Native change: new store build, sent to Play's production track and to App Review; the app
  shows "Update".

## Configuration

| Where | What |
|---|---|
| App › Settings | Discogs token ([get one](https://www.discogs.com/settings/developers)); optional YouTube Data API v3 key (100 searches a day free) |
| EAS (production) | `ADMOB_ANDROID_APP_ID`, `ADMOB_IOS_APP_ID`, `EXPO_PUBLIC_ADMOB_BANNER_ANDROID`, `EXPO_PUBLIC_ADMOB_BANNER_IOS` |
| `mobile/store-compliance.json` | Stores the app ships to, privacy policy URLs, developer ids per store ("More apps" link, default popuri.fm) |
| GitHub secrets | `EXPO_TOKEN`, `SUBMODULE_TOKEN` (reads both submodules), `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY` |
| GitHub variable | `STORE_LIVE=true` once the app is live: turns on automatic updates |

## Languages

The app is in 41 languages, including right-to-left ones (Arabic, Hebrew, Persian, Urdu). It starts
in the phone's language (English if it is not one of them); the language button changes it.
To add a language:
1. copy `mobile/src/i18n/locales/en.ts` to `<code>.ts` (BCP-47: `pt`, `zh-Hant`...) and translate it;
   plural texts need the language's CLDR forms (`.few`, `.many`...);
2. add a line to `mobile/src/i18n/languages.ts` (its own name; `rtl: true` if written right to left);
3. `npm run i18n:native` (iOS camera prompt, store language list), then `npm test`, which checks
   keys, `{parameters}` and plural forms.

Translations other than English and French are machine-made: have native speakers review them.

## Tests

```bash
cd mobile && npm test            # 272 tests
```

UI palette and fonts come from [tk-ui-kit](https://github.com/CyrilGendarme/tk-ui-kit-popuri)
(`mobile/src/theme.ts`; Staatliches and DM Sans, SIL OFL).
