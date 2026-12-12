/**
 * Unit tests for captureSlice.
 * Pure reducer tests — no React Native runtime needed.
 */
import reducer, {
  setImageUri,
  ocrStart,
  ocrSuccess,
  ocrFailure,
  artistOcrStart,
  artistOcrSuccess,
  artistOcrFailure,
  setMode,
  reset,
} from '../src/store/slices/captureSlice';

const emptyRead = { imageUri: null, blocks: [], loading: false, error: null };

const initialState = {
  mode: 'catno' as const,
  artist: emptyRead,
  imageUri: null,
  blocks: [],
  raw_text: '',
  loading: false,
  error: null,
};

describe('captureSlice', () => {
  // ── initial state ──────────────────────────────────────────────────────────

  it('returns the initial state when called with undefined', () => {
    expect(reducer(undefined, { type: '@@INIT' })).toEqual(initialState);
  });

  // ── setImageUri ────────────────────────────────────────────────────────────

  it('setImageUri: stores the URI and resets OCR state', () => {
    const dirtyState = {
      ...initialState,
      artist: { ...emptyRead, imageUri: 'file://artist.jpg' },
      imageUri: 'file://old.jpg',
      blocks: [{ text: 'OLD', confidence: 0.9 }],
      raw_text: 'OLD',
      loading: false,
      error: 'previous error',
    };

    const next = reducer(dirtyState, setImageUri('file://new.jpg'));

    expect(next.imageUri).toBe('file://new.jpg');
    expect(next.blocks).toEqual([]);
    expect(next.raw_text).toBe('');
    expect(next.error).toBeNull();
    expect(next.artist).toEqual(emptyRead);
  });

  // ── ocrStart ───────────────────────────────────────────────────────────────

  it('ocrStart: sets loading=true and clears error', () => {
    const state = { ...initialState, error: 'old error' };
    const next = reducer(state, ocrStart());

    expect(next.loading).toBe(true);
    expect(next.error).toBeNull();
  });

  // ── ocrSuccess ─────────────────────────────────────────────────────────────

  it('ocrSuccess: stores blocks and raw_text, clears loading', () => {
    const state = { ...initialState, loading: true };
    const payload = {
      blocks: [{ text: 'NORD008', confidence: 0.97 }],
      raw_text: 'NORD008',
    };

    const next = reducer(state, ocrSuccess(payload));

    expect(next.loading).toBe(false);
    expect(next.blocks).toEqual(payload.blocks);
    expect(next.raw_text).toBe('NORD008');
  });

  it('ocrSuccess: replaces previous blocks entirely', () => {
    const state = {
      ...initialState,
      loading: true,
      blocks: [{ text: 'OLD', confidence: 0.5 }],
      raw_text: 'OLD',
    };
    const payload = { blocks: [{ text: 'NEW', confidence: 0.99 }], raw_text: 'NEW' };

    const next = reducer(state, ocrSuccess(payload));

    expect(next.blocks).toHaveLength(1);
    expect(next.blocks[0].text).toBe('NEW');
  });

  // ── ocrFailure ─────────────────────────────────────────────────────────────

  it('ocrFailure: stores error message, clears loading', () => {
    const state = { ...initialState, loading: true };
    const next = reducer(state, ocrFailure('OCR timed out'));

    expect(next.loading).toBe(false);
    expect(next.error).toBe('OCR timed out');
  });

  // ── reset ──────────────────────────────────────────────────────────────────

  it('reset: returns to initial state', () => {
    const dirty = {
      ...initialState,
      imageUri: 'file://img.jpg',
      blocks: [{ text: 'X', confidence: 0.8 }],
      raw_text: 'X',
      loading: true,
      error: 'something',
    };

    expect(reducer(dirty, reset())).toEqual(initialState);
  });

  // ── mode and the artist scan ───────────────────────────────────────────────

  it('setMode switches the scan mode, and reset keeps it', () => {
    const state = reducer(undefined, setMode('titleArtist'));
    expect(state.mode).toBe('titleArtist');
    expect(reducer(state, reset()).mode).toBe('titleArtist');
  });

  it('artist scan: start, success and failure', () => {
    let state = reducer(undefined, artistOcrStart('file://artist.jpg'));
    expect(state.artist).toEqual({ ...emptyRead, imageUri: 'file://artist.jpg', loading: true });
    const ok = reducer(state, artistOcrSuccess([{ text: 'MOODYMANN', confidence: 0.9 }]));
    expect(ok.artist.loading).toBe(false);
    expect(ok.artist.blocks[0].text).toBe('MOODYMANN');
    state = reducer(state, artistOcrFailure('timeout'));
    expect(state.artist.error).toBe('timeout');
    expect(state.artist.loading).toBe(false);
  });
});
