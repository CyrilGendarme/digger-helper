# Releasing the app on Google Play and the App Store

The app is built and submitted with [EAS](https://docs.expo.dev/eas/) (Expo
Application Services): it builds in the cloud, so no Mac is needed for iOS.

## The three builds

`app.config.ts` makes three variants of the app, chosen by the EAS profile:

| Profile | For | App id | API |
|---|---|---|---|
| `development` | Daily work (Expo Go, or a dev client build) | `…diggerhelper.dev` | Through the Expo dev server's proxy, as today |
| `preview` | Installable test builds (Android APK, iOS ad hoc) | `…diggerhelper.preview` | `EXPO_PUBLIC_API_URL`, https |
| `production` | The stores | `…diggerhelper` | `EXPO_PUBLIC_API_URL`, https |

Each has its own app id, so all three can be installed on one phone.

**The backend address is built into the app.** Store and preview builds have no
Expo dev server to forward API calls, so they call `EXPO_PUBLIC_API_URL`
directly, and changing it later needs a new build. The build stops with an
error if it is missing or not https.

## One-time setup

### 1. Put the backend online, over HTTPS, at a stable address

Something like `https://api.your-domain/api/v1`, reachable from any network.
Options, from simplest:
- `deploy/linux` on a VPS, behind a reverse proxy that handles HTTPS
  (e.g. Caddy) and your own domain.
- A Cloudflare **named** tunnel to the machine running the backend.
  (The quick tunnel of `API_MODE=cloudflare` changes address on every restart:
  fine for testing, not for a published app.)

On that backend, set a real `DISCOGS_TOKEN`, a 10-character `APP_PASSCODE` and a
random `SECRET_KEY`.

### 2. Accounts

| Account | Cost | Needed for |
|---|---|---|
| [Expo](https://expo.dev/signup) | Free tier | Building with EAS |
| [Apple Developer Program](https://developer.apple.com/programs/) | 99 USD / year | App Store, TestFlight, iOS test builds |
| [Google Play Console](https://play.google.com/console/signup) | 25 USD once | Google Play |

New **personal** Google Play accounts must run a closed test (at least 12
testers for 14 days, at the time of writing) before they can publish to
production. Check the current rule when you create the account.

### 3. Choose the app id, for good

`APP_ID` in `app.config.ts` (now `io.github.cyrilgendarme.diggerhelper`) becomes
the Android package and iOS bundle id. Neither store lets you change it after the
first upload.

### 4. Link the project to EAS

```bash
npm install -g eas-cli
cd mobile
eas login
eas init                 # prints the project id
```

Paste the project id into `EAS_PROJECT_ID` in `app.config.ts` and commit it.

Then store the backend address on EAS (it is not secret, but it differs per
build):

```bash
eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://api.your-domain/api/v1 --visibility plaintext
eas env:create --environment preview    --name EXPO_PUBLIC_API_URL --value https://api.your-domain/api/v1 --visibility plaintext
```

### 5. Create the apps in the stores

- **App Store Connect** › Apps › New App, with the bundle id from step 3.
- **Play Console** › Create app. Google only accepts automated uploads once a
  first build exists: upload the first `.aab` by hand (download it from the EAS
  build page) to the internal testing track.

### 6. Signing and submission credentials

- **Signing:** let EAS create and keep the keys: answer yes when `eas build`
  asks (Apple sign-in is needed once for iOS). Keep the Android upload key on EAS:
  losing it means a support request to Google.
- **Submitting from EAS** (`eas credentials`):
  - iOS › App Store Connect API Key: let EAS create one, or upload a `.p8`
    created in App Store Connect › Users and Access › Integrations.
  - Android › Google Service Account key: create a service account in Google
    Cloud, invite it in Play Console › Users and permissions with release
    rights, then upload its JSON key here. Never commit it (`mobile/secrets/`
    and `*service-account*.json` are git-ignored).

### 7. Store pages

Everything to fill in is in [`store/`](store/):
- `listing.md`: names, descriptions, keywords, category, rating answers.
- `privacy-policy.md`: publish it at a public URL; both stores ask for it.
- `privacy-forms.md`: answers for Play's Data safety and Apple's App Privacy.
- `review-notes.md`: the passcode and test steps for the reviewers.
- `screenshots/`: sizes and suggested shots.
- `play-icon-512.png` and `play-feature-graphic.png`: Play Console graphics.

Items marked **[to fill]** need your decision (contact email, hosting, log
retention, reviewer passcode).

## Test builds

```bash
cd mobile
npm run build:preview    # Android APK + iOS ad hoc build
```

EAS prints a link and QR code to install them. iOS ad hoc builds only install on
registered iPhones: register them first with `eas device:create`.

`npm run build:dev` makes a development build (a custom Expo Go with this app's
native code), for debugging native features. Expo Go keeps working for everyday
development.

## Releasing a version

1. Raise `version` in `app.config.ts` (e.g. `1.0.0` → `1.1.0`): it is the version
   shown in the stores. Build numbers are raised automatically by EAS.
2. Build and submit:
   ```bash
   cd mobile
   npm run release          # build both, then submit to both stores
   ```
   Or from GitHub: Actions › Mobile CI › Run workflow (needs the `EXPO_TOKEN`
   secret and a `store` environment, which can require an approval).
3. Finish in the stores:
   - **Google Play:** the build arrives as a draft on the internal testing track.
     Test it, then promote it to closed testing or production in Play Console.
   - **App Store:** the build arrives in TestFlight after processing. Test it,
     then attach it to the version in App Store Connect and submit for review.

`npm run submit:android` or `npm run submit:ios` resubmits the latest build
without rebuilding.

## Before each submission

- [ ] The production backend is online, with a valid `DISCOGS_TOKEN`.
- [ ] The reviewer passcode in `review-notes.md` works on it.
- [ ] Tested on a preview or TestFlight build: scan, Title + artist, results, player.
- [ ] `privacy-policy.md` and `privacy-forms.md` still match what the app does.

## Things the stores may question

- **Passcode screen:** reviewers need the passcode (step 7). An app that only a
  closed group can use may be refused a public App Store listing; TestFlight and
  Play closed testing have no such issue, and suit a personal tool.
- **Third-party content:** the app searches YouTube, SoundCloud, Discogs and
  Bandcamp. Embedding YouTube and SoundCloud players is allowed; scraping
  YouTube or Bandcamp pages may go against their terms. Using the official APIs
  where they exist (YouTube Data API key, Discogs token) is safer.
- **Over-the-air updates** are not set up: every change, even JavaScript only,
  needs a new store build. `expo-updates` (EAS Update) can be added later.
