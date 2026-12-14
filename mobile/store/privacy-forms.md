# Store privacy forms

Answers for Google Play's **Data safety** form and Apple's **App Privacy** form,
matching `privacy-policy.md`. Re-check them whenever the app starts sending or
storing something new.

## Google Play: Data safety

| Question | Answer |
|---|---|
| Does the app collect or share user data? | Yes |
| Is all data encrypted in transit? | Yes (store builds require an https API) |
| Can users request deletion? | Yes, by email (see the privacy policy) |

| Data type | Collected | Shared | Purpose | Optional | Processed ephemerally |
|---|---|---|---|---|---|
| Photos and videos › Photos | Yes | No | App functionality | Yes (typing works without the camera) | **Yes** (not stored) |
| App activity › In-app search history | Yes | Yes (search text to Discogs, YouTube, SoundCloud, Bandcamp) | App functionality | No | No (kept in server logs) |

Everything else: not collected.

## Apple: App Privacy

- **Data used to track you:** none.
- **Data linked to you:** none (there are no accounts; the passcode is shared).
- **Data not linked to you:**
  - _User Content › Photos or Videos_: App Functionality.
  - _Search History_: App Functionality.
