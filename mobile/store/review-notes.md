# Notes for app reviewers

Paste into App Store Connect (App Review Information › Notes) and Google Play
Console (App content › App access: "All functionality is available without
special access"; the Discogs token below is only needed for Discogs lookups).

---

Digger Helper identifies vinyl records from a photo of the sleeve or label.
It needs no account: text is read on the phone and searches go directly to
Discogs and YouTube.

**Discogs lookups** need a free Discogs token. To try them, open Settings (gear
icon, top right of the camera screen) and paste this one: **[to fill: a
reviewer token, revoked after the review]**. Without it, scanning and the
YouTube, SoundCloud and Bandcamp search links still work.

**To try it:**
1. Allow camera access.
2. Point the camera at the catalog number on a record sleeve or label (for
   example "WARP 001" printed on a page or screen also works), keep it inside
   the red frame and tap the round button. The results open immediately.
3. Without a record at hand: tap "Type it" and enter a catalog number such as
   `WAP 39` or an album name.
4. "Title + artist" (under the camera) reads the album title, then the artist
   name, for sleeves without a catalog number.

A banner ad (Google AdMob) shows under the camera. In the EU, Google's consent
form appears at the first launch; Settings › Ad privacy choices reopens it.

The camera is only used to read text on the sleeve; the photo is cropped to the
frame, read on the phone and not stored. The app never records audio.

---

**Before submitting:** create a Discogs token for the reviewers
(https://www.discogs.com/settings/developers), paste it above, and revoke it
once the review is done.
