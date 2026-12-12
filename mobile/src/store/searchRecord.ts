import type { Dispatch } from '@reduxjs/toolkit';

import {
  discogsFailure,
  discogsStart,
  discogsSuccess,
  mediaFailure,
  mediaStart,
  mediaStartForDiscogsResult,
  mediaSuccess,
  reset,
  setSelectedDiscogsResult,
  setQuery,
  setTitleArtist,
  setYoutubeOnly,
} from './slices/recordSlice';
import { searchDiscogs } from '../services/discogsApi';
import { searchMedia, type MediaSearchQuery } from '../services/searchApi';
import { looksLikeCatalogRef } from '../utils/catalog';
import type { DiscogsResult } from '../types/record';
import type { RecordState } from './slices/recordSlice';

/** Id of the most recent search; responses from older searches are dropped. */
let latestSearchId = 0;
let activeMediaController: AbortController | null = null;

/** Changes whenever a search starts (lets a scan tell whether the user searched meanwhile). */
export function searchGeneration(): number {
  return latestSearchId;
}

/** Prevents pending results from a previous screen/search from being applied. */
export function invalidateSearches(): void {
  latestSearchId += 1;
  cancelActiveMediaSearch();
}

const errorMessage = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function cancelActiveMediaSearch() {
  activeMediaController?.abort();
  activeMediaController = null;
}

function mediaQueryForResult(result: DiscogsResult, recordRef?: string): MediaSearchQuery {
  return {
    artist: result.artist,
    record: result.title,
    record_ref: recordRef,
  };
}

async function runMediaSearch(
  dispatch: Dispatch,
  searchId: number,
  query: MediaSearchQuery,
  discogsResultId: number | null,
): Promise<void> {
  cancelActiveMediaSearch();
  const controller = new AbortController();
  activeMediaController = controller;
  if (discogsResultId === null) {
    dispatch(mediaStart());
  } else {
    dispatch(mediaStartForDiscogsResult(discogsResultId));
  }

  try {
    const res = await searchMedia(query, controller.signal);
    if (searchId !== latestSearchId || activeMediaController !== controller) return;
    dispatch(mediaSuccess(res.links));
  } catch (e: unknown) {
    if (controller.signal.aborted) return;
    if (searchId !== latestSearchId || activeMediaController !== controller) return;
    dispatch(mediaFailure(errorMessage(e, 'Media search error')));
  } finally {
    if (activeMediaController === controller) activeMediaController = null;
  }
}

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
    cancelActiveMediaSearch();
    const isCurrent = () => id === latestSearchId;

    dispatch(reset());
    dispatch(setQuery(query));
    if (!query) return;

    const isCatno = looksLikeCatalogRef(query);
    dispatch(discogsStart());
    let first: DiscogsResult | undefined;
    try {
      const res = await searchDiscogs(isCatno ? { catno: query, q: query } : { q: query });
      if (!isCurrent()) return;
      dispatch(discogsSuccess(res.results));
      first = res.results[0];
    } catch (e: unknown) {
      if (!isCurrent()) return;
      dispatch(discogsFailure(errorMessage(e, 'Discogs error')));
    }

    await runMediaSearch(
      dispatch,
      id,
      first ? mediaQueryForResult(first, isCatno ? query : undefined) : { record: query },
      first?.id ?? null,
    );
  };
}

/** Select a Discogs release and search media for that exact result. */
export function selectDiscogsResult(resultId: number) {
  return async (dispatch: Dispatch, getState: () => { record: RecordState }): Promise<void> => {
    const state = getState().record;
    const result = state.discogsResults.find((candidate) => candidate.id === resultId);
    if (!result) return;

    const mediaIsForResult = state.mediaDiscogsId === resultId && state.mediaError === null;
    if (state.selectedDiscogsId === resultId && mediaIsForResult) return;

    dispatch(setSelectedDiscogsResult(resultId));
    if (mediaIsForResult) return;

    const recordRef = result.catno || (looksLikeCatalogRef(state.query) ? state.query : undefined);
    await runMediaSearch(
      dispatch,
      latestSearchId,
      mediaQueryForResult(result, recordRef),
      resultId,
    );
  };
}

/**
 * Thunk: look an album up by its title and artist name.
 *
 * 1. Discogs, by artist and release title (the backend falls back to both as free text).
 * 2. Found: the media platforms, with the first release's artist and title, as for a
 *    catalog number.
 * 3. Not found (or Discogs failed): YouTube only, with the title and artist as given.
 *
 * Either field can be empty. Stale responses are dropped as in searchRecord.
 */
export function searchTitleArtist(rawTitle: string, rawArtist: string) {
  return async (dispatch: Dispatch): Promise<void> => {
    const title = rawTitle.trim();
    const artist = rawArtist.trim();
    const id = ++latestSearchId;
    cancelActiveMediaSearch();
    const isCurrent = () => id === latestSearchId;

    dispatch(reset());
    dispatch(setTitleArtist({ title, artist }));
    if (!title && !artist) return;

    dispatch(discogsStart());
    let first: DiscogsResult | undefined;
    try {
      const res = await searchDiscogs({ album: title || undefined, artist: artist || undefined });
      if (!isCurrent()) return;
      dispatch(discogsSuccess(res.results));
      first = res.results[0];
    } catch (e: unknown) {
      if (!isCurrent()) return;
      dispatch(discogsFailure(errorMessage(e, 'Discogs error')));
    }

    if (!first?.title) dispatch(setYoutubeOnly(true));
    await runMediaSearch(
      dispatch,
      id,
      first
        ? mediaQueryForResult(first)
        : title
          ? { artist: artist || undefined, record: title, platforms: ['youtube'] }
          : { record: artist, platforms: ['youtube'] },
      first?.id ?? null,
    );
  };
}
