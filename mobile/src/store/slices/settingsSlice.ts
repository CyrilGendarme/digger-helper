import { createSlice, PayloadAction } from '@reduxjs/toolkit';

/** What the UI needs to know about the stored keys (the keys stay in services/settings). */
interface SettingsState {
  /** False until the stored keys have been read at startup. */
  restored: boolean;
  discogsConfigured: boolean;
  youtubeConfigured: boolean;
}

const initialState: SettingsState = {
  restored: false,
  discogsConfigured: false,
  youtubeConfigured: false,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    keysLoaded(state, action: PayloadAction<{ discogsToken: string; youtubeApiKey: string }>) {
      state.restored = true;
      state.discogsConfigured = !!action.payload.discogsToken;
      state.youtubeConfigured = !!action.payload.youtubeApiKey;
    },
  },
});

export const { keysLoaded } = settingsSlice.actions;
export default settingsSlice.reducer;
