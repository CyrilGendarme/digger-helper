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

Keys are entered in the app (gear icon on the camera screen) and kept in the phone's secure storage.

**Ads:** an AdMob banner under the camera, from `@mps/mobile-ads` in the
[multiplatform-payment-systems](https://github.com/CyrilGendarme/multiplatform-payment-systems)
submodule. Consent form at first launch in the EU/UK; test ads outside production builds.

```
mobile/         the app: Expo / React Native, TypeScript, Redux Toolkit           · Jest
  src/ocr/      OCR ranking (parity-tested against the former Python server's)
  src/services/ Discogs, YouTube, ML Kit, settings, ad units
  vendor/       multiplatform-payment-systems (git submodule): @mps/mobile-ads
  store/        store listing, privacy policy, review notes, graphics
  DEPLOY.md     full store release guide
scripts/        setup.sh: dependencies, mobile/.env with your development keys
```

## Run locally

```bash
git clone --recurse-submodules https://github.com/CyrilGendarme/digger-helper.git
scripts/setup.sh             # submodule, npm packages, mobile/.env
cd mobile && npx expo start --tunnel      # or: npx expo start  (phone on the same network)
```

- **Expo Go** (scan the QR code) runs everything except text reading and ads, which need native
  code: type the reference instead.
- **Development build**, to scan: build it once and install it on the phone, then
  `npx expo start --dev-client`. Build with `npm run build:dev` (EAS, in the cloud), or locally with
  `npx expo run:android` (Android SDK) or `npx expo run:ios` (Xcode).

**Keys in development:** put yours in `mobile/.env` (`EXPO_PUBLIC_DISCOGS_TOKEN`, optional
`EXPO_PUBLIC_YOUTUBE_API_KEY`; `scripts/setup.sh` copies them from the root `.env`). Expo Go
and the dev client use them; release builds never contain them, and their users paste their own
[Discogs token](https://www.discogs.com/settings/developers) in Settings (gear icon).

**VS Code** (Run and Debug):
- **Build: dev client, …**: once, to get scanning. Choose Android with a local SDK (phone on USB:
  it installs and starts the app), Android or iPhone in the cloud (EAS: install from the printed
  link; run `eas init` first).
- **App: dev client**: daily work with the installed dev build. **App: Expo Go**: no scanning.
- **App: tests**. Terminal › Run Task has the rest.

## Publish on Google Play and the App Store

Builds are made in the cloud with [EAS](https://docs.expo.dev/eas/) (no Mac needed). Details:
[mobile/DEPLOY.md](mobile/DEPLOY.md). `mobile/app.config.ts` has three variants, which can be
installed side by side:

| EAS profile | For |
|---|---|
| `development` | dev client, with scanning (`…diggerhelper.dev`) |
| `preview` | test builds installed from a link (`…diggerhelper.preview`) |
| `production` | the stores (`…diggerhelper`) |

No server to host: each build is the whole app.

**One-time setup:**
1. Accounts: [Expo](https://expo.dev/signup) (free), [Apple Developer](https://developer.apple.com/programs/)
   (99 USD/year), [Google Play Console](https://play.google.com/console/signup) (25 USD once).
2. Check `APP_ID` in `mobile/app.config.ts` (`io.github.cyrilgendarme.diggerhelper`): permanent after the first upload.
3. Link to EAS:
   ```bash
   npm install -g eas-cli && cd mobile && eas login
   eas init     # paste the project id into EAS_PROJECT_ID in app.config.ts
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
build for review. Before submitting, put a reviewer Discogs token in
`mobile/store/review-notes.md` (revoke it after the review).

New personal Google Play accounts need a closed test (currently 12 testers, 14 days) before going
public.

## Configuration

In the app (Settings), stored on the phone:

| Key | |
|---|---|
| Discogs token | needed for Discogs, from [discogs.com/settings/developers](https://www.discogs.com/settings/developers) |
| YouTube API key | optional, [YouTube Data API v3](https://console.cloud.google.com/) (100 searches a day on the free quota); restrict it to that API |

AdMob (production builds, on EAS): `ADMOB_ANDROID_APP_ID`, `ADMOB_IOS_APP_ID`,
`EXPO_PUBLIC_ADMOB_BANNER_ANDROID`, `EXPO_PUBLIC_ADMOB_BANNER_IOS`; see
[DEPLOY.md](mobile/DEPLOY.md#4-ads-admob).

In development only, `EXPO_PUBLIC_DISCOGS_TOKEN` and `EXPO_PUBLIC_YOUTUBE_API_KEY` in `mobile/.env`
are used when nothing is saved (release bundles drop them). EAS builds use `APP_VARIANT` (set per profile) and optionally `APP_ID` and
`EAS_PROJECT_ID`.

## Tests

```bash
cd mobile && npm test            # 248 tests
```

UI palette and fonts come from [tk-ui-kit](https://github.com/CyrilGendarme/tk-ui-kit-popuri)
(`mobile/src/theme.ts`; Staatliches and DM Sans, SIL OFL).
