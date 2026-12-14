import type { Dispatch } from '@reduxjs/toolkit';

import {
  artistOcrFailure,
  artistOcrStart,
  artistOcrSuccess,
  ocrFailure,
  ocrStart,
  ocrSuccess,
  reset as resetCapture,
  setImageUri,
} from './slices/captureSlice';
import { reset as resetRecord } from './slices/recordSlice';
import { invalidateSearches, searchGeneration, searchRecord, searchTitleArtist } from './searchRecord';
import { extractTextFromImage } from '../services/ocrApi';
import { t } from '../i18n';

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : t('error.readLabel'));

/**
 * Thunk: read the catalog number in a scanned image, then search it straight
 * away. The user lands on the results while this runs; the best reading fills
 * the search box and the other readings become one-tap suggestions.
 *
 * If the user starts their own search while the image is being read, the
 * reading is still shown as a suggestion but does not replace their search.
 */
export function scanAndSearch(imageUri: string) {
  return async (dispatch: Dispatch): Promise<void> => {
    invalidateSearches();
    dispatch(resetRecord());
    dispatch(setImageUri(imageUri));
    dispatch(ocrStart());
    const generation = searchGeneration();
    try {
      const result = await extractTextFromImage(imageUri, 'catno');
      dispatch(ocrSuccess(result));
      const best = result.blocks[0]?.text?.trim();
      if (best && searchGeneration() === generation) {
        await searchRecord(best)(dispatch);
      }
    } catch (e: unknown) {
      dispatch(ocrFailure(errorMessage(e)));
    }
  };
}

// ── Title + artist: two shots ───────────────────────────────────────────────

/** Best reading of the title shot, once read ('' if nothing or it failed). */
let pendingTitle: Promise<string> = Promise.resolve('');

/**
 * Thunk, first shot: start reading the album title in the background while the
 * user frames the artist name.
 */
export function scanTitle(imageUri: string) {
  return (dispatch: Dispatch): void => {
    invalidateSearches();
    dispatch(resetRecord());
    dispatch(setImageUri(imageUri));
    dispatch(ocrStart());
    pendingTitle = extractTextFromImage(imageUri, 'text').then(
      (result) => {
        dispatch(ocrSuccess(result));
        return result.blocks[0]?.text?.trim() ?? '';
      },
      (e: unknown) => {
        dispatch(ocrFailure(errorMessage(e)));
        return '';
      },
    );
  };
}

/**
 * Thunk, second shot: read the artist name (none when the user skipped it),
 * wait for the title, then search both. As with scanAndSearch, a search the
 * user started meanwhile is not replaced.
 */
export function scanArtistAndSearch(imageUri: string | null) {
  return async (dispatch: Dispatch): Promise<void> => {
    const generation = searchGeneration();
    let artist = Promise.resolve('');
    if (imageUri) {
      dispatch(artistOcrStart(imageUri));
      artist = extractTextFromImage(imageUri, 'text').then(
        (result) => {
          dispatch(artistOcrSuccess(result.blocks));
          return result.blocks[0]?.text?.trim() ?? '';
        },
        (e: unknown) => {
          dispatch(artistOcrFailure(errorMessage(e)));
          return '';
        },
      );
    }
    const [title, name] = await Promise.all([pendingTitle, artist]);
    if ((title || name) && searchGeneration() === generation) {
      await searchTitleArtist(title, name)(dispatch);
    }
  };
}

/** Start over without a scan: empty search box, no results. */
export function startManualSearch() {
  return (dispatch: Dispatch): void => {
    invalidateSearches();
    pendingTitle = Promise.resolve('');
    dispatch(resetCapture());
    dispatch(resetRecord());
  };
}
