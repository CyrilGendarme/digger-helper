import type { StatusTone } from '../components/StatusStrip';

export interface SearchState {
  /** The label is being read (OCR running). */
  reading?: boolean;
  /** Reading the label failed (network, server...). */
  readError?: string | null;
  /** A scan was read but no text was found. */
  nothingRead?: boolean;
  query: string;
  /** Title + artist search (the prompts name both fields). */
  titleArtist?: boolean;
  /** Nothing on Discogs: only YouTube was searched. */
  youtubeOnly?: boolean;
  discogsLoading: boolean;
  discogsError: string | null;
  discogsCount: number;
  mediaLoading: boolean;
  mediaError: string | null;
  mediaCount: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Summary of the scan and search for the results screen's status strip. */
export function searchStatus(s: SearchState): { message: string; tone: StatusTone } {
  if (s.reading) return { message: s.titleArtist ? 'Reading the sleeve…' : 'Reading the label…', tone: 'busy' };
  if (!s.query.trim()) {
    const what = s.titleArtist ? 'the title and artist' : 'the catalog number';
    if (s.readError) return { message: `OCR failed: ${s.readError} · Type ${what} above.`, tone: 'danger' };
    if (s.nothingRead) return { message: `No text found. Type ${what} above.`, tone: 'warning' };
    if (s.titleArtist) return { message: 'Type the album title and artist.', tone: 'normal' };
    return { message: 'Type a catalog number, artist or title.', tone: 'normal' };
  }
  if (s.discogsLoading) return { message: 'Looking up Discogs…', tone: 'busy' };
  if (s.youtubeOnly) {
    if (s.mediaLoading) return { message: 'Not on Discogs. Searching YouTube…', tone: 'busy' };
    if (s.mediaError) return { message: 'Not on Discogs, and the YouTube search failed.', tone: 'danger' };
    if (s.mediaCount === 0) {
      return { message: 'Not on Discogs or YouTube. Edit the title or artist above.', tone: 'warning' };
    }
    return { message: `Not on Discogs. ${plural(s.mediaCount, 'YouTube link')}.`, tone: 'warning' };
  }
  if (s.mediaLoading) return { message: 'Searching YouTube, SoundCloud & Bandcamp…', tone: 'busy' };

  const failed = [s.discogsError && 'Discogs', s.mediaError && 'media search'].filter(Boolean);
  const found = `${plural(s.discogsCount, 'release')} · ${plural(s.mediaCount, 'link')}`;
  if (failed.length === 2) return { message: 'Discogs and media search failed.', tone: 'danger' };
  if (failed.length === 1) return { message: `${found}. ${failed[0]} failed.`, tone: 'warning' };
  if (s.discogsCount === 0 && s.mediaCount === 0) {
    return { message: 'Nothing found. Edit the text above or try a suggestion.', tone: 'warning' };
  }
  return { message: `Ready. ${found}.`, tone: 'success' };
}
