import type { StatusTone } from '../components/StatusStrip';
import { t, tCount } from '../i18n';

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

/** Summary of the scan and search for the results screen's status strip. */
export function searchStatus(s: SearchState): { message: string; tone: StatusTone } {
  if (s.reading) return { message: t(s.titleArtist ? 'info.readingSleeve' : 'info.readingLabel'), tone: 'busy' };
  if (!s.query.trim()) {
    const what = t(s.titleArtist ? 'status.whatTitleArtist' : 'status.whatCatno');
    if (s.readError) return { message: t('status.ocrFailed', { error: s.readError, what }), tone: 'danger' };
    if (s.nothingRead) return { message: t('status.noText', { what }), tone: 'warning' };
    if (s.titleArtist) return { message: t('status.typeTitleArtist'), tone: 'normal' };
    return { message: t('status.typeQuery'), tone: 'normal' };
  }
  if (s.discogsLoading) return { message: t('status.lookingUpDiscogs'), tone: 'busy' };
  if (s.youtubeOnly) {
    if (s.mediaLoading) return { message: t('status.notOnDiscogsSearching'), tone: 'busy' };
    if (s.mediaError) return { message: t('status.notOnDiscogsYoutubeFailed'), tone: 'danger' };
    if (s.mediaCount === 0) return { message: t('status.notOnDiscogsOrYoutube'), tone: 'warning' };
    return { message: t('status.notOnDiscogsLinks', { links: tCount('count.youtubeLink', s.mediaCount) }), tone: 'warning' };
  }
  if (s.mediaLoading) return { message: t('status.searchingAll'), tone: 'busy' };

  const found = `${tCount('count.release', s.discogsCount)} · ${tCount('count.link', s.mediaCount)}`;
  if (s.discogsError && s.mediaError) return { message: t('status.bothFailed'), tone: 'danger' };
  if (s.discogsError) return { message: t('status.discogsFailed', { found }), tone: 'warning' };
  if (s.mediaError) return { message: t('status.mediaFailed', { found }), tone: 'warning' };
  if (s.discogsCount === 0 && s.mediaCount === 0) return { message: t('status.nothingFound'), tone: 'warning' };
  return { message: t('status.ready', { found }), tone: 'success' };
}
