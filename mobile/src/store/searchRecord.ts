import type { Dispatch } from '@reduxjs/toolkit';

import {
  discogsFailure,
  discogsStart,
  discogsSuccess,
  mediaFailure,
  mediaStart,
  mediaSuccess,
  reset,
  setQuery,
} from './slices/recordSlice';
import { searchDiscogs } from '../services/discogsApi';
import { searchMedia } from '../services/searchApi';
import { looksLikeCatalogRef } from '../utils/catalog';

/** Id of the most recent search; responses from older searches are dropped. */
let latestSearchId = 0;

/** Changes whenever a search starts (lets a scan tell whether the user searched meanwhile). */
export function searchGeneration(): number {
  return latestSearchId;
}

const errorMessage = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/**
 * Thunk: look `query` up on Discogs, then search the media platforms.
 *
 * 1. Clear previous results, so nothing from an earlier record is shown meanwhile.
 * 2. Discogs: a catalog-number-shaped query is searched as a catalog number (the
 *    backend retries other spellings, then free text); anything else as free text.
 * 3. Media: artist + title of the first Discogs result, or the query itself.
 *
 * If a newer search starts before this one finishes, this one stops updating
 * the store, so a slow older response can never overwrite newer results.
 */
export function searchRecord(rawQuery: string) {
  return async (dispatch: Dispatch): Promise<void> => {
    const query = rawQuery.trim();
    const id = ++latestSearchId;
    const isCurrent = () => id === latestSearchId;

    dispatch(reset());
    dispatch(setQuery(query));
    if (!query) return;

    const isCatno = looksLikeCatalogRef(query);
    dispatch(discogsStart());
    let firstArtist: string | undefined;
    let firstTitle: string | undefined;
    try {
      const res = await searchDiscogs(isCatno ? { catno: query, q: query } : { q: query });
      if (!isCurrent()) return;
      dispatch(discogsSuccess(res.results));
      firstArtist = res.results[0]?.artist;
      firstTitle = res.results[0]?.title;
    } catch (e: unknown) {
      if (!isCurrent()) return;
      dispatch(discogsFailure(errorMessage(e, 'Discogs error')));
    }

    dispatch(mediaStart());
    try {
      const res = await searchMedia(
        firstTitle
          ? { artist: firstArtist, record: firstTitle, record_ref: isCatno ? query : undefined }
          : { record: query },
      );
      if (!isCurrent()) return;
      dispatch(mediaSuccess(res.links));
    } catch (e: unknown) {
      if (!isCurrent()) return;
      dispatch(mediaFailure(errorMessage(e, 'Media search error')));
    }
  };
}
