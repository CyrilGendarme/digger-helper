import type { Dispatch } from '@reduxjs/toolkit';

import {
  discogsFailure,
  discogsStart,
  discogsSuccess,
  mediaFailure,
  mediaStart,
  mediaSuccess,
  reset,
} from './slices/recordSlice';
import { searchDiscogs } from '../services/discogsApi';
import { searchMedia } from '../services/searchApi';
import type { RecordInfo } from '../types/record';

/** Id of the most recent search; responses from older searches are dropped. */
let latestSearchId = 0;

const errorMessage = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/**
 * Thunk: look the record up on Discogs, then search the media platforms.
 *
 * 1. Clear previous results, so nothing from an earlier record is shown meanwhile.
 * 2. Fetch Discogs results.
 * 3. Build the media query from the first result's artist + title, falling back
 *    to the raw input fields if Discogs returns nothing or fails.
 * 4. Search YouTube / SoundCloud / Bandcamp with that query.
 *
 * If a newer search starts before this one finishes, this one stops updating
 * the store, so a slow older response can never overwrite newer results.
 */
export function searchRecord(info: RecordInfo) {
  return async (dispatch: Dispatch): Promise<void> => {
    const id = ++latestSearchId;
    const isCurrent = () => id === latestSearchId;

    dispatch(reset());
    dispatch(discogsStart());
    let firstArtist: string | undefined;
    let firstTitle: string | undefined;
    try {
      const res = await searchDiscogs({
        artist: info.artist_name,
        album: info.album_name,
        catno: info.record_ref,
      });
      if (!isCurrent()) return;
      dispatch(discogsSuccess(res.results));
      firstArtist = res.results[0]?.artist;
      firstTitle = res.results[0]?.title;
    } catch (e: unknown) {
      if (!isCurrent()) return;
      dispatch(discogsFailure(errorMessage(e, 'Discogs error')));
    }

    const mediaArtist = firstArtist || info.artist_name || '';
    const mediaRecord = firstTitle || info.album_name || info.record_ref || '';
    if (!mediaArtist || !mediaRecord) return;

    dispatch(mediaStart());
    try {
      const res = await searchMedia({
        artist: mediaArtist,
        record: mediaRecord,
        record_ref: info.record_ref || undefined,
      });
      if (!isCurrent()) return;
      dispatch(mediaSuccess(res.links));
    } catch (e: unknown) {
      if (!isCurrent()) return;
      dispatch(mediaFailure(errorMessage(e, 'Media search error')));
    }
  };
}
