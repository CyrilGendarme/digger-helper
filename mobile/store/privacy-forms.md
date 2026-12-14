# Store privacy forms

Answers for Google Play's **Data safety** form and Apple's **App Privacy** form,
matching `privacy-policy.md`. The app has no server: photos are read on the
phone, and searches go from the phone to Discogs and Google. Ads come from the
Google Mobile Ads SDK (AdMob), whose data use must be declared too. Re-check these
answers whenever the app starts sending or storing something new.

## Google Play: Data safety

| Question | Answer |
|---|---|
| Does the app collect or share user data? | Yes, see below **[to confirm]** |
| Is all data encrypted in transit? | Yes (Discogs and Google APIs are https only) |
| Can users request deletion? | Nothing is stored off the phone; deleting the app removes the keys |

| Data type | Collected | Shared | Purpose | Optional | Processed ephemerally |
|---|---|---|---|---|---|
| App activity › In-app search history | Yes (sent to Discogs and Google to run the search) | No (user-initiated search) **[to confirm]** | App functionality | No | Yes (the app keeps nothing) |
| App info and performance › Diagnostics | Yes (by Google ML Kit and the Mobile Ads SDK) **[to confirm against the SDKs' data disclosures]** | No | Analytics | No | No |
| Device or other IDs (advertising ID) | Yes (Mobile Ads SDK) **[to confirm]** | Yes (Google) | Advertising or marketing | No | No |
| Location › Approximate location (from the IP address) | Yes (Mobile Ads SDK) **[to confirm]** | Yes (Google) | Advertising or marketing | No | No |
| App activity › App interactions (ad taps, views) | Yes (Mobile Ads SDK) **[to confirm]** | Yes (Google) | Advertising or marketing, Analytics | No | No |

Also answer **Contains ads: Yes** (Play Console › App content › Ads), and
declare the advertising ID use (App content › Advertising ID: Advertising).

Photos are processed on the phone and never leave it: not "collected" in
Google's sense.

The SDKs' disclosures, to copy into the form:
- ML Kit: https://developers.google.com/ml-kit/android-data-disclosure
- Google Mobile Ads SDK: https://developers.google.com/admob/android/privacy/play-data-disclosure

## Apple: App Privacy

- **Data used to track you:** none, as long as the app does not ask for App
  Tracking Transparency permission (it does not: ads on iOS are then not
  personalised with the IDFA) **[to confirm]**.
- **Data linked to you:** none (there are no accounts).
- **Data not linked to you:**
  - _Search History_: App Functionality (sent to Discogs and Google).
  - _Diagnostics › Performance Data_: by Google ML Kit and the Mobile Ads SDK **[to confirm]**.
  - _Location › Coarse Location_, _Usage Data › Advertising Data_, _Identifiers ›
    Device ID_: Third-Party Advertising (Mobile Ads SDK) **[to confirm against
    https://developers.google.com/admob/ios/privacy/data-disclosure]**.
- Apple's privacy manifest: nothing to add, the SDK ships its own
  `PrivacyInfo.xcprivacy`, merged at build time.
