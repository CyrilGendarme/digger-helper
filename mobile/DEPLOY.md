# Releasing the app on Google Play and the App Store

The app is built and submitted with [EAS](https://docs.expo.dev/eas/) (Expo
Application Services): it builds in the cloud, so no Mac is needed for iOS.

## The three builds

`app.config.ts` makes three variants of the app, chosen by the EAS profile:

| Profile | For | App id |
|---|---|---|
| `development` | Daily work: a dev client build with scanning | `…diggerhelper.dev` |
| `preview` | Installable test builds (Android APK, iOS ad hoc) | `…diggerhelper.preview` |
| `production` | The stores | `…diggerhelper` |

Each has its own app id, so all three can be installed on one phone.

**The app is standalone.** Text reading (ML Kit), Discogs and YouTube run on the
phone; there is no server to host. Each user enters their own Discogs token
(and optionally a YouTube API key) in the app's Settings.

## One-time setup

### 1. Accounts

| Account | Cost | Needed for |
|---|---|---|
| [Expo](https://expo.dev/signup) | Free tier | Building with EAS |
| [Apple Developer Program](https://developer.apple.com/programs/) | 99 USD / year | App Store, TestFlight, iOS test builds |
| [Google Play Console](https://play.google.com/console/signup) | 25 USD once | Google Play |

New **personal** Google Play accounts must run a closed test (at least 12
testers for 14 days, at the time of writing) before they can publish to
production. Check the current rule when you create the account.

### 2. Choose the app id, for good

`APP_ID` in `app.config.ts` (now `io.github.cyrilgendarme.diggerhelper`) becomes
the Android package and iOS bundle id. Neither store lets you change it after the
first upload.

### 3. Link the project to EAS

```bash
npm install -g eas-cli
cd mobile
eas login
eas init                 # prints the project id
```

Paste the project id into `EAS_PROJECT_ID` in `app.config.ts` and commit it.

No API keys go on EAS: release builds ignore `EXPO_PUBLIC_DISCOGS_TOKEN` (it is
read only in development bundles), and each user pastes their own token in Settings.

### 4. Ads (AdMob)

The banner on the camera screen comes from `@mps/mobile-ads`, in the
`multiplatform-payment-systems` submodule (`mobile/vendor/`). Development and
preview builds show Google's test ads; production shows yours:

1. In [AdMob](https://admob.google.com), add one app per platform (link them to
   the store listings once published) and a **banner** ad unit in each.
2. AdMob › Privacy & messaging: create the **GDPR** consent message (EU, UK,
   Switzerland) for both apps. The app shows it at first launch.
3. Put the ids on EAS for the production build:
   ```bash
   eas env:create --environment production --name ADMOB_ANDROID_APP_ID --value ca-app-pub-…~… --visibility plaintext
   eas env:create --environment production --name ADMOB_IOS_APP_ID --value ca-app-pub-…~… --visibility plaintext
   eas env:create --environment production --name EXPO_PUBLIC_ADMOB_BANNER_ANDROID --value ca-app-pub-…/… --visibility plaintext
   eas env:create --environment production --name EXPO_PUBLIC_ADMOB_BANNER_IOS --value ca-app-pub-…/… --visibility plaintext
   ```
   Without the app ids the build uses Google's sample ids (with a warning);
   without the unit ids, production shows no ads.
4. Publish an `app-ads.txt` on the developer website set in the store listings
   (AdMob › Apps › app-ads.txt shows the line to add).

The submodule must be checked out before building (`scripts/setup.sh` does it;
or `git submodule update --init`): EAS uploads it from your working copy. In
GitHub Actions the checkout fetches it: that repository is private, so add a
`SUBMODULE_TOKEN` secret (a fine-grained token with read access to
`multiplatform-payment-systems` and `digger-helper` contents).

### 5. Create the apps in the stores

- **App Store Connect** › Apps › New App, with the bundle id from step 2.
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
- `review-notes.md`: a reviewer Discogs token and test steps for the reviewers.
- `screenshots/`: sizes and suggested shots.
- `play-icon-512.png` and `play-feature-graphic.png`: Play Console graphics.

Items marked **[to fill]** need your decision (contact email, reviewer token);
**[to confirm]** items need checking against Google's ML Kit data disclosure.

## Test builds

```bash
cd mobile
npm run build:preview    # Android APK + iOS ad hoc build
```

EAS prints a link and QR code to install them. iOS ad hoc builds only install on
registered iPhones: register them first with `eas device:create`.

`npm run build:dev` makes a development build (a custom Expo Go with this app's
native code, ML Kit included): install it once, then `npx expo start --dev-client`.
Expo Go still runs the app, without text reading.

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

- [ ] A fresh reviewer Discogs token is in `review-notes.md` (revoke it after the review).
- [ ] The production AdMob ids are set on EAS, and a production build shows a real banner (not "Test Ad").
- [ ] Tested on a preview or TestFlight build: scan, Title + artist, results, player.
- [ ] `privacy-policy.md` and `privacy-forms.md` still match what the app does.

## Things the stores may question

- **Bring your own token:** Discogs needs each user's own token. The app still
  scans and offers search links without one, so the reviewer can use it as is.
- **Third-party content:** the app uses only official APIs (Discogs, YouTube
  Data API) and plain links to SoundCloud and Bandcamp search pages; it scrapes
  nothing. Embedding YouTube and SoundCloud players is allowed.
- **Over-the-air updates** are not set up: every change, even JavaScript only,
  needs a new store build. `expo-updates` (EAS Update) can be added later.
