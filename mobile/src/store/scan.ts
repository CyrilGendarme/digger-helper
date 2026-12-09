import type { Dispatch } from '@reduxjs/toolkit';

import { ocrFailure, ocrStart, ocrSuccess, reset as resetCapture, setImageUri } from './slices/captureSlice';
import { reset as resetRecord } from './slices/recordSlice';
import { searchGeneration, searchRecord } from './searchRecord';
import { extractTextFromImage } from '../services/ocrApi';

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
    dispatch(resetRecord());
    dispatch(setImageUri(imageUri));
    dispatch(ocrStart());
    const generation = searchGeneration();
    try {
      const result = await extractTextFromImage(imageUri);
      dispatch(ocrSuccess(result));
      const best = result.blocks[0]?.text?.trim();
      if (best && searchGeneration() === generation) {
        await searchRecord(best)(dispatch);
      }
    } catch (e: unknown) {
      dispatch(ocrFailure(e instanceof Error ? e.message : 'Could not read the label.'));
    }
  };
}

/** Start over without a scan: empty search box, no results. */
export function startManualSearch() {
  return (dispatch: Dispatch): void => {
    dispatch(resetCapture());
    dispatch(resetRecord());
  };
}
