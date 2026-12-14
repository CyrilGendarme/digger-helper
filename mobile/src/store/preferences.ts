import type { Dispatch } from '@reduxjs/toolkit';

import { applyPreferences, savePreferences, type Preferences } from '../services/preferences';
import { restartApp, setDirection } from '../services/direction';
import { isRtl } from '../i18n';
import { preferencesChanged } from './slices/preferencesSlice';
import type { RootState } from '.';

/** Thunk: change some display preferences, apply them now and save them. */
export function updatePreferences(change: Partial<Preferences>) {
  return (dispatch: Dispatch, getState: () => RootState): void => {
    const next = { ...getState().preferences, ...change };
    applyPreferences(next);
    dispatch(preferencesChanged(next));
    const save = savePreferences(next).catch((e) => console.warn('[preferences] save', e));
    // To or from a right-to-left language: the mirrored layout needs a restart.
    if (setDirection(isRtl(next.language))) void save.then(restartApp);
  };
}

/** The key that remounts the screens when the theme or the language changes. */
export function appearanceKey(p: Preferences): string {
  return `${p.theme}-${p.contrast}-${p.language}`;
}
