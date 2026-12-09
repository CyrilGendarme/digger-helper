import type { StatusTone } from '../components/StatusStrip';

export interface SearchState {
  discogsLoading: boolean;
  discogsError: string | null;
  discogsCount: number;
  mediaLoading: boolean;
  mediaError: string | null;
  mediaCount: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One-line summary of the search for the results screen's status strip. */
export function searchStatus(s: SearchState): { message: string; tone: StatusTone } {
  if (s.discogsLoading) return { message: 'Looking up Discogs…', tone: 'busy' };
  if (s.mediaLoading) return { message: 'Searching YouTube, SoundCloud & Bandcamp…', tone: 'busy' };

  const failed = [s.discogsError && 'Discogs', s.mediaError && 'media search'].filter(Boolean);
  const found = `${plural(s.discogsCount, 'release')} · ${plural(s.mediaCount, 'link')}`;
  if (failed.length === 2) return { message: 'Discogs and media search failed.', tone: 'danger' };
  if (failed.length === 1) return { message: `${found}. ${failed[0]} failed.`, tone: 'warning' };
  if (s.discogsCount === 0 && s.mediaCount === 0) return { message: 'Nothing found.', tone: 'warning' };
  return { message: `Ready. ${found}.`, tone: 'success' };
}
