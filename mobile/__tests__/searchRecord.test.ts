import { configureStore } from '@reduxjs/toolkit';

import captureReducer from '../src/store/slices/captureSlice';
import recordReducer from '../src/store/slices/recordSlice';
import { searchGeneration, searchRecord } from '../src/store/searchRecord';
import { scanAndSearch, startManualSearch } from '../src/store/scan';
import { searchDiscogs } from '../src/services/discogsApi';
import { searchMedia } from '../src/services/searchApi';
import { extractTextFromImage } from '../src/services/ocrApi';
import type { DiscogsResult, DiscogsSearchResponse } from '../src/types/record';
import type { MediaLink, MediaSearchResponse } from '../src/types/search';
import type { OCRResponse } from '../src/types/ocr';

jest.mock('../src/services/discogsApi', () => ({ searchDiscogs: jest.fn() }));
jest.mock('../src/services/searchApi', () => ({ searchMedia: jest.fn() }));
jest.mock('../src/services/ocrApi', () => ({ extractTextFromImage: jest.fn() }));

const mockDiscogs = searchDiscogs as jest.MockedFunction<typeof searchDiscogs>;
const mockMedia = searchMedia as jest.MockedFunction<typeof searchMedia>;
const mockOcr = extractTextFromImage as jest.MockedFunction<typeof extractTextFromImage>;

const release = (overrides: Partial<DiscogsResult> = {}): DiscogsResult => ({
  id: 1,
  title: 'Mango',
  artist: 'Quantic',
  resource_url: 'https://www.discogs.com/release/1',
  tracklist: [],
  ...overrides,
});
const link = (title: string): MediaLink => ({
  platform: 'youtube',
  title,
  url: `https://youtube.com/watch?v=${title}`,
});
const discogsRes = (results: DiscogsResult[]): DiscogsSearchResponse => ({ results, total: results.length });
const mediaRes = (links: MediaLink[]): MediaSearchResponse => ({ links });
const ocrRes = (...texts: string[]): OCRResponse => ({
  blocks: texts.map((text, i) => ({ text, confidence: 1 - i / 10 })),
  raw_text: texts[0] ?? '',
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function makeStore() {
  return configureStore({ reducer: { capture: captureReducer, record: recordReducer } });
}

beforeEach(() => {
  mockDiscogs.mockReset();
  mockMedia.mockReset();
  mockOcr.mockReset();
});

describe('searchRecord', () => {
  it('searches a catalog number as catno, then media from the first release', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([release({ artist: 'Quantic', title: 'Mango' })]));
    mockMedia.mockResolvedValue(mediaRes([link('a')]));

    await store.dispatch(searchRecord(' TRU123 '));

    expect(mockDiscogs).toHaveBeenCalledWith({ catno: 'TRU123', q: 'TRU123' });
    expect(mockMedia).toHaveBeenCalledWith({ artist: 'Quantic', record: 'Mango', record_ref: 'TRU123' });
    const s = store.getState().record;
    expect(s.query).toBe('TRU123');
    expect(s.discogsResults).toHaveLength(1);
    expect(s.mediaLinks).toEqual([link('a')]);
    expect(s.discogsLoading).toBe(false);
    expect(s.mediaLoading).toBe(false);
  });

  it('searches other text as free text', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(searchRecord('Quantic Mango'));

    expect(mockDiscogs).toHaveBeenCalledWith({ q: 'Quantic Mango' });
  });

  it('searches media with the query alone when Discogs finds nothing', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([link('x')]));

    await store.dispatch(searchRecord('XYZ9'));

    expect(mockMedia).toHaveBeenCalledWith({ record: 'XYZ9' });
    expect(store.getState().record.mediaLinks).toEqual([link('x')]);
  });

  it('still searches media when Discogs fails', async () => {
    const store = makeStore();
    mockDiscogs.mockRejectedValue(new Error('Discogs search failed (500): boom'));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(searchRecord('Nova Dawn'));

    expect(store.getState().record.discogsError).toBe('Discogs search failed (500): boom');
    expect(mockMedia).toHaveBeenCalledWith({ record: 'Nova Dawn' });
  });

  it('does nothing but clear for blank text', async () => {
    const store = makeStore();
    await store.dispatch(searchRecord('   '));
    expect(mockDiscogs).not.toHaveBeenCalled();
    expect(store.getState().record.query).toBe('');
  });

  it('shows no stale results while the new search is loading', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValueOnce(discogsRes([release()]));
    mockMedia.mockResolvedValueOnce(mediaRes([link('old')]));
    await store.dispatch(searchRecord('Quantic Mango'));

    const pending = deferred<DiscogsSearchResponse>();
    mockDiscogs.mockReturnValueOnce(pending.promise);
    const running = store.dispatch(searchRecord('Other'));

    const s = store.getState().record;
    expect(s.query).toBe('Other');
    expect(s.discogsLoading).toBe(true);
    expect(s.discogsResults).toEqual([]);
    expect(s.mediaLinks).toEqual([]);

    pending.resolve(discogsRes([]));
    mockMedia.mockResolvedValueOnce(mediaRes([]));
    await running;
  });

  it('ignores responses from a search superseded by a newer one', async () => {
    const store = makeStore();
    const slow = deferred<DiscogsSearchResponse>();
    mockDiscogs.mockReturnValueOnce(slow.promise);
    const first = store.dispatch(searchRecord('First One'));

    mockDiscogs.mockResolvedValueOnce(discogsRes([release({ id: 2, title: 'Two', artist: 'Second' })]));
    mockMedia.mockResolvedValueOnce(mediaRes([link('second')]));
    await store.dispatch(searchRecord('Second Two'));

    slow.resolve(discogsRes([release({ id: 1, title: 'One', artist: 'First' })]));
    await first;

    const s = store.getState().record;
    expect(s.query).toBe('Second Two');
    expect(s.discogsResults.map((r) => r.id)).toEqual([2]);
    expect(s.mediaLinks).toEqual([link('second')]);
    expect(mockMedia).toHaveBeenCalledTimes(1);
  });

  it('bumps the search generation', async () => {
    const before = searchGeneration();
    await makeStore().dispatch(searchRecord(''));
    expect(searchGeneration()).toBe(before + 1);
  });
});

describe('scanAndSearch', () => {
  it('reads the label and searches the best reading straight away', async () => {
    const store = makeStore();
    mockOcr.mockResolvedValue(ocrRes('TRU 123', 'TRU 128'));
    mockDiscogs.mockResolvedValue(discogsRes([release()]));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(scanAndSearch('file:///crop.jpg'));

    expect(mockOcr).toHaveBeenCalledWith('file:///crop.jpg');
    expect(mockDiscogs).toHaveBeenCalledWith({ catno: 'TRU 123', q: 'TRU 123' });
    const { capture, record } = store.getState();
    expect(capture.imageUri).toBe('file:///crop.jpg');
    expect(capture.loading).toBe(false);
    expect(capture.blocks.map((b) => b.text)).toEqual(['TRU 123', 'TRU 128']);
    expect(record.query).toBe('TRU 123');
  });

  it('clears the previous results while the new label is read', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([release()]));
    mockMedia.mockResolvedValue(mediaRes([link('old')]));
    await store.dispatch(searchRecord('OLD 1'));

    const reading = deferred<OCRResponse>();
    mockOcr.mockReturnValueOnce(reading.promise);
    const scan = store.dispatch(scanAndSearch('file:///new.jpg'));

    const { capture, record } = store.getState();
    expect(capture.loading).toBe(true);
    expect(record.query).toBe('');
    expect(record.discogsResults).toEqual([]);
    expect(record.mediaLinks).toEqual([]);

    reading.resolve(ocrRes());
    await scan;
  });

  it('does not search when nothing was read', async () => {
    const store = makeStore();
    mockOcr.mockResolvedValue(ocrRes());

    await store.dispatch(scanAndSearch('file:///blank.jpg'));

    expect(mockDiscogs).not.toHaveBeenCalled();
    expect(store.getState().capture.blocks).toEqual([]);
    expect(store.getState().record.query).toBe('');
  });

  it('keeps the user’s own search if they typed while the label was read', async () => {
    const store = makeStore();
    const reading = deferred<OCRResponse>();
    mockOcr.mockReturnValueOnce(reading.promise);
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([]));
    const scan = store.dispatch(scanAndSearch('file:///crop.jpg'));

    await store.dispatch(searchRecord('Typed By Hand'));
    reading.resolve(ocrRes('TRU 123'));
    await scan;

    expect(store.getState().record.query).toBe('Typed By Hand');
    expect(mockDiscogs).toHaveBeenCalledTimes(1);
    // The reading is still available as a suggestion.
    expect(store.getState().capture.blocks[0].text).toBe('TRU 123');
  });

  it('records a reading failure', async () => {
    const store = makeStore();
    mockOcr.mockRejectedValue(new Error('OCR request timed out.'));

    await store.dispatch(scanAndSearch('file:///crop.jpg'));

    expect(store.getState().capture.error).toBe('OCR request timed out.');
    expect(store.getState().capture.loading).toBe(false);
    expect(mockDiscogs).not.toHaveBeenCalled();
  });
});

describe('startManualSearch', () => {
  it('clears the scan and the results', async () => {
    const store = makeStore();
    mockOcr.mockResolvedValue(ocrRes());
    await store.dispatch(scanAndSearch('file:///crop.jpg'));

    store.dispatch(startManualSearch());

    expect(store.getState().capture.imageUri).toBeNull();
    expect(store.getState().record.query).toBe('');
  });
});
