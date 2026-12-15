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
`multiplatform-payment-systems`, `mobile-app-multiplatform-compliance` and
`digger-helper` contents).

### 5. Create the apps in the stores

- **App Store Connect** › Apps › New App, with the bundle id from step 2.
- **Play Console** › Create app. Google only accepts automated uploads once a
  first build exists: upload the first `.aab` by hand (download it from the EAS
  build page). Later builds go to the production track automatically.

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

## The first release (by hand)

1. Build and submit:
   ```bash
   cd mobile
   npm run release          # build both, then submit to both stores
   ```
   Or from GitHub: Actions › Mobile CI › Run workflow (needs the `EXPO_TOKEN`
   secret and a `store` environment, which can require an approval).
2. Finish in the stores:
   - **Google Play:** the very first `.aab` must be uploaded by hand (step 5).
     New personal accounts also need a closed test (12 testers, 14 days) before
     production access.
   - **App Store:** fill the version page in App Store Connect, attach the build
     and submit it for review yourself, once.

`npm run submit:android` or `npm run submit:ios` resubmits the latest build
without rebuilding.

## Automatic updates: every push on main

Once the app is live in both stores, every push on `main` that touches `mobile/`
reaches the installed apps. The app checks at launch and when it comes back to
the front (at most every 30 minutes) and shows a banner:

| Change pushed | What CI does | What users see |
|---|---|---|
| JavaScript, assets (most changes) | `eas update` to the `production` channel | "An update is ready. Restart" |
| Native code (new library, native config, Expo upgrade) | production build, submitted to both stores | "A new version is in the store. Update" |

The choice is automatic: the [fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/)
of the native code is compared with the existing builds
([continuous-deploy-fingerprint](https://github.com/expo/expo-github-action/tree/main/continuous-deploy-fingerprint)).
An over-the-air update only reaches builds with the same fingerprint (`runtimeVersion`
policy `fingerprint` in `app.config.ts`), so it can never crash an older build.

- **Google Play:** new builds go straight to the production track (`eas.json` ›
  `submit` › `releaseStatus: completed`). Play still reviews them, usually within hours.
  In the app, Play downloads the update in the background and installs it.
- **App Store:** EAS uploads the build to App Store Connect; the
  [iOS App Review](../.github/workflows/ios-review.yml) workflow (every 3 hours)
  then creates the version, attaches the build, and submits it for review. It is
  released automatically when Apple approves it. In the app, "Update" opens the App Store page.
- **Store version:** CI sets `APP_VERSION` to `1.0.<run number>` on the EAS
  `production` environment before each deploy, so each store build gets a new
  version. It is not part of the fingerprint, so it never forces a build.

**To turn it on** (GitHub › Settings › Secrets and variables › Actions):

1. `EAS_PROJECT_ID` is filled in `app.config.ts` (step 3): over-the-air updates need it.
2. Secrets: `EXPO_TOKEN` (expo.dev › Access tokens), `SUBMODULE_TOKEN` (step 4).
3. Secrets for App Review, from an App Store Connect API key with the App Manager
   role (Users and Access › Integrations): `ASC_KEY_ID`, `ASC_ISSUER_ID`,
   `ASC_PRIVATE_KEY` (the content of the `.p8` file).
4. Variable `STORE_LIVE` = `true`, after the first release is live in both stores.
   Until then, pushes only run the tests.
5. Optional variable `IOS_BUNDLE_ID` if you changed `APP_ID`.

Check the review step without changing anything: Actions › iOS App Review › Run
workflow, with "Read only". The review script (`store/tools/ios-review.mjs`) has
not yet run against a real App Store Connect account.

What is never automatic: store listing changes, screenshots, privacy answers,
and Apple's review itself. A rejected iOS version stays rejected until the next
build is submitted, or until you answer Apple in App Store Connect.

## Other Android stores

The app also ships to Samsung Galaxy Store, HUAWEI AppGallery, Xiaomi GetApps, vivo
V-Appstore, Tencent MyApp, HONOR App Market, ONE store and PhonePe Appstore
(formerly Indus Appstore). Aptoide copies the Google Play build by itself. Each store gets a
build made to its rules. The rules and their sources are in the
[`mobile-app-multiplatform-compliance`](vendor/mobile-app-multiplatform-compliance/README.md)
submodule; this app's settings are in [`store-compliance.json`](store-compliance.json).

| Store build | What changes from the Play build |
|---|---|
| All of them | APK, not AAB. No over-the-air updates and no Play in-app update: the store updates the app. "More apps" opens that store's developer page (or popuri.fm). Privacy notice at first launch (not PhonePe), before ads start |
| Huawei, HONOR, Tencent | Also no AdMob: these phones have no Google Play services, and Google is blocked in mainland China |

### Once

1. Fill [`store-compliance.json`](store-compliance.json):
   - the privacy policy URL (`privacyPolicy.default`, plus a Simplified Chinese page for
     `tencent`);
   - your developer ids per store, after the first releases.
2. Publish the privacy policy with the "Privacy notice at first launch" section of
   [`store/privacy-policy.md`](store/privacy-policy.md).
3. Signing: every store build is signed with the same EAS key as the Play upload, so one
   package and one key are registered everywhere (Android developer verification, Aptoide).
   With Play App Signing, choose at the first Play upload whether Play may use that key as
   the app signing key. If not, register both keys in developer verification.
4. Accounts: `npm run stores:checklist` lists each store's documents and payments, with
   their sources. Mainland China (Tencent, and the China channels of the others) needs a
   Chinese entity: until then, leave mainland China out of the countries in each console.

### Each release, in three steps

1. **Check:** `npm run stores:check`. It evaluates each store's build config: native modules
   left out, permissions, OTA off, target SDK. It runs in CI on every push.
2. **Build:** Actions › Store builds › Run workflow, with all stores or a few. Locally:
   `eas build --profile store-<id> --platform android` (`npm run stores:builds` lists the
   profiles).
3. **Upload** each APK from its EAS build page into the store's console, by hand. The workflow
   summary has the build links and every store's checklist. Neither store review nor upload is
   automated yet; Samsung and Huawei have publishing APIs if that becomes worth it.

Stores without over-the-air updates get JavaScript changes only through a new build: run
step 2 when a release is worth it, not on every push.

`npm run stores:eas` rewrites the `store-*` profiles in `eas.json` after a store is added to
`store-compliance.json`. `npm run stores:check` fails while they are out of date.

## Before each submission

- [ ] A fresh reviewer Discogs token is in `review-notes.md` and in App Store Connect / Play Console review notes. With automatic updates every store build is reviewed: keep a long-lived reviewer token there.
- [ ] The production AdMob ids are set on EAS, and a production build shows a real banner (not "Test Ad").
- [ ] Tested on a preview or TestFlight build: scan, Title + artist, results, player.
- [ ] `privacy-policy.md` and `privacy-forms.md` still match what the app does.
- [ ] Other Android stores: `npm run stores:check` passes, and each store's `npm run stores:checklist <store>` items are done.

## Things the stores may question

- **Bring your own token:** Discogs needs each user's own token. The app still
  scans and offers search links without one, so the reviewer can use it as is.
- **Third-party content:** the app uses only official APIs (Discogs, YouTube
  Data API) and plain links to SoundCloud and Bandcamp search pages; it scrapes
  nothing. Embedding YouTube and SoundCloud players is allowed.
- **Over-the-air updates** are not set up: every change, even JavaScript only,
  needs a new store build. `expo-updates` (EAS Update) can be added later.
