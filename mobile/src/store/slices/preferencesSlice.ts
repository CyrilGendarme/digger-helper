import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { defaultPreferences, type Preferences } from '../../services/preferences';

/** The display preferences in use (see services/preferences). */
const preferencesSlice = createSlice({
  name: 'preferences',
  initialState: (): Preferences => defaultPreferences(),
  reducers: {
    preferencesChanged: (_state, action: PayloadAction<Preferences>) => action.payload,
  },
});

export const { preferencesChanged } = preferencesSlice.actions;
export default preferencesSlice.reducer;
