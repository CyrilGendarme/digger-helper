import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { TextBlock } from '../../types/ocr';

/** What the camera scans: a catalog number, or the album title then the artist name. */
export type ScanMode = 'catno' | 'titleArtist';

/** One scanned crop and what was read in it. */
export interface ScanRead {
  imageUri: string | null;
  blocks: TextBlock[];
  loading: boolean;
  error: string | null;
}

interface CaptureState {
  mode: ScanMode;
  /** The main scan: the catalog number, or the album title in titleArtist mode. */
  imageUri: string | null;
  blocks: TextBlock[];
  raw_text: string;
  loading: boolean;
  error: string | null;
  /** titleArtist mode: the second scan, the artist name. */
  artist: ScanRead;
}

const emptyRead: ScanRead = { imageUri: null, blocks: [], loading: false, error: null };

const initialState: CaptureState = {
  mode: 'catno',
  imageUri: null,
  blocks: [],
  raw_text: '',
  loading: false,
  error: null,
  artist: emptyRead,
};

const captureSlice = createSlice({
  name: 'capture',
  initialState,
  reducers: {
    setMode(state, action: PayloadAction<ScanMode>) {
      state.mode = action.payload;
    },
    /** Starts a new scan: forgets the previous one (artist scan included). */
    setImageUri(state, action: PayloadAction<string>) {
      state.imageUri = action.payload;
      state.blocks = [];
      state.raw_text = '';
      state.error = null;
      state.artist = emptyRead;
    },
    ocrStart(state) {
      state.loading = true;
      state.error = null;
    },
    ocrSuccess(state, action: PayloadAction<{ blocks: TextBlock[]; raw_text: string }>) {
      state.loading = false;
      state.blocks = action.payload.blocks;
      state.raw_text = action.payload.raw_text;
    },
    ocrFailure(state, action: PayloadAction<string>) {
      state.loading = false;
      state.error = action.payload;
    },
    artistOcrStart(state, action: PayloadAction<string>) {
      state.artist = { ...emptyRead, imageUri: action.payload, loading: true };
    },
    artistOcrSuccess(state, action: PayloadAction<TextBlock[]>) {
      state.artist.loading = false;
      state.artist.blocks = action.payload;
    },
    artistOcrFailure(state, action: PayloadAction<string>) {
      state.artist.loading = false;
      state.artist.error = action.payload;
    },
    /** Clears the scans; the chosen mode stays. */
    reset: (state) => ({ ...initialState, mode: state.mode }),
  },
});

export const {
  setMode,
  setImageUri,
  ocrStart,
  ocrSuccess,
  ocrFailure,
  artistOcrStart,
  artistOcrSuccess,
  artistOcrFailure,
  reset,
} = captureSlice.actions;
export default captureSlice.reducer;
