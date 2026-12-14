# Store listing

Copy for App Store Connect and Google Play Console. Limits are given per field.
Items marked **[to fill]** need a decision before submitting.

## Identity

| Field | Value |
|---|---|
| App name (both stores, 30 chars) | Digger Helper |
| iOS subtitle (30 chars) | Scan a sleeve, find the record |
| Bundle ID / package | `io.github.cyrilgendarme.diggerhelper` (see `APP_ID` in `app.config.ts`; permanent once published) |
| Category | Music |
| Price | Free |
| Support URL / email | **[to fill]** |
| Privacy policy URL | **[to fill]** (publish `privacy-policy.md`, e.g. as a GitHub Pages page) |

## Google Play short description (80 chars)

Scan a record sleeve's catalog number and find the release and where to hear it.

## Description (Play: 4000 chars, App Store: 4000 chars)

Digger Helper is a companion for record diggers.

Point the camera at a sleeve or a label and tap once. The app reads the catalog
number and goes straight to the results:

- The release on Discogs: label, format, year, tracklist and market prices.
- Where to listen: matching videos and tracks, playable in the app.
- Where to buy the digital release, when it is available.

No catalog number on the sleeve? Switch to Title + artist and shoot the album
title, then the artist name.

Built for real sleeves: stylised type, busy artwork, glare and tilted photos.
Every reading can be corrected in one tap, and the other possible readings are
offered as suggestions.

## App Store keywords (100 chars, comma-separated)

vinyl,records,discogs,catalog,crate digging,dj,record shop,scanner,ocr,music

> Check that naming third-party services in the keywords and description is
> acceptable for both stores' metadata rules; drop them if a reviewer objects.

## Graphics

| Asset | File | Notes |
|---|---|---|
| App icon | `assets/images/icon.png` (1024×1024, no transparency) | Used by both stores via the build |
| Play icon | `store/play-icon-512.png` (512×512) | Upload in Play Console |
| Play feature graphic | `store/play-feature-graphic.png` (1024×500) | Upload in Play Console |
| Screenshots | `store/screenshots/` | See its README |

Regenerate the icons and graphics with `python store/tools/make_icons.py`.

## Ratings questionnaires

- **Ads:** Play Console › App content › Ads: **Yes**. App Store: nothing to
  declare beyond App Privacy.
- **Play content rating (IARC):** no violence, sexuality, language, drugs, gambling,
  or user-generated content; users cannot interact or share location. Expected
  rating: Everyone / PEGI 3.
- **App Store age rating:** answer "None" everywhere except "Unrestricted web
  access": **No** (the player only opens video and track pages, other links open
  in the browser). Expected rating: 4+.
