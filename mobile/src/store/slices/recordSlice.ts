import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DiscogsResult } from '../../types/record';
import { MediaLink } from '../../types/search';

export interface RecordState {
  /** The text the current results are for (shown in the search box). */
  query: string;
  /** Title + artist search: the fields searched (query joins them). */
  title: string;
  artist: string;
  /** Nothing on Discogs for a title + artist search: only YouTube was searched. */
  youtubeOnly: boolean;

  discogsLoading: boolean;
  discogsError: string | null;
  discogsResults: DiscogsResult[];
  /** Discogs release currently selected for its media results. */
  selectedDiscogsId: number | null;

  mediaLoading: boolean;
  mediaError: string | null;
  mediaLinks: MediaLink[];
  /** Discogs release whose media search produced (or is producing) mediaLinks. */
  mediaDiscogsId: number | null;
}

const initialState: RecordState = {
  query: '',
  title: '',
  artist: '',
  youtubeOnly: false,
  discogsLoading: false,
  discogsError: null,
  discogsResults: [],
  selectedDiscogsId: null,
  mediaLoading: false,
  mediaError: null,
  mediaLinks: [],
  mediaDiscogsId: null,
};

const recordSlice = createSlice({
  name: 'record',
  initialState,
  reducers: {
    setQuery(state, action: PayloadAction<string>) {
      state.query = action.payload;
    },
    setTitleArtist(state, action: PayloadAction<{ title: string; artist: string }>) {
      state.title = action.payload.title;
      state.artist = action.payload.artist;
      state.query = [action.payload.artist, action.payload.title].filter(Boolean).join(' ');
    },
    setYoutubeOnly(state, action: PayloadAction<boolean>) {
      state.youtubeOnly = action.payload;
    },
    discogsStart(state) {
      state.discogsLoading = true;
      state.discogsError = null;
    },
    discogsSuccess(state, action: PayloadAction<DiscogsResult[]>) {
      state.discogsLoading = false;
      state.discogsResults = action.payload;
      state.selectedDiscogsId = action.payload[0]?.id ?? null;
      state.mediaDiscogsId = null;
    },
    discogsFailure(state, action: PayloadAction<string>) {
      state.discogsLoading = false;
      state.discogsError = action.payload;
    },
    mediaStart(state) {
      state.mediaLoading = true;
      state.mediaError = null;
      state.mediaDiscogsId = null;
    },
    mediaStartForDiscogsResult(state, action: PayloadAction<number>) {
      state.mediaLoading = true;
      state.mediaError = null;
      state.mediaLinks = [];
      state.mediaDiscogsId = action.payload;
    },
    setSelectedDiscogsResult(state, action: PayloadAction<number>) {
      state.selectedDiscogsId = action.payload;
    },
    mediaSuccess(state, action: PayloadAction<MediaLink[]>) {
      state.mediaLoading = false;
      state.mediaLinks = action.payload;
    },
    mediaFailure(state, action: PayloadAction<string>) {
      state.mediaLoading = false;
      state.mediaError = action.payload;
    },
    reset: () => initialState,
  },
});

export const {
  setQuery,
  setTitleArtist,
  setYoutubeOnly,
  discogsStart,
  discogsSuccess,
  discogsFailure,
  mediaStart,
  mediaStartForDiscogsResult,
  setSelectedDiscogsResult,
  mediaSuccess,
  mediaFailure,
  reset,
} = recordSlice.actions;

export default recordSlice.reducer;

