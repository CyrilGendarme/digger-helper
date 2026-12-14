# Notes for app reviewers

Paste into App Store Connect (App Review Information › Notes, with the passcode
under Sign-in information) and Google Play Console (App content › App access ›
"All or some functionality is restricted", with instructions).

---

Digger Helper identifies vinyl records from a photo of the sleeve or label.

**Access:** the app opens on a passcode screen. Passcode: **[to fill: a
reviewer passcode, 10 letters or digits]**. It unlocks automatically once typed.

**To try it:**
1. Allow camera access.
2. Point the camera at the catalog number on a record sleeve or label (for
   example "WARP 001" printed on a page or screen also works), keep it inside
   the red frame and tap the round button. The results open immediately.
3. Without a record at hand: tap "Type it" and enter a catalog number such as
   `WAP 39` or an album name.
4. "Title + artist" (under the camera) reads the album title, then the artist
   name, for sleeves without a catalog number.

The camera is only used to read text on the sleeve; the photo is cropped to the
frame, read on our server and not stored. The app never records audio.

---

**Before submitting:** set the reviewer passcode as `APP_PASSCODE` on the
production backend (or one the reviewer can use), and make sure the backend is
online, with a valid `DISCOGS_TOKEN`, for the whole review.
