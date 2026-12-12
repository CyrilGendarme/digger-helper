import { configureStore } from '@reduxjs/toolkit';

import captureReducer from '../src/store/slices/captureSlice';
import recordReducer from '../src/store/slices/recordSlice';
import {
  searchGeneration,
  searchRecord,
  searchTitleArtist,
  selectDiscogsResult,
} from '../src/store/searchRecord';
import { scanAndSearch, scanArtistAndSearch, scanTitle, startManualSearch } from '../src/store/scan';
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
    expect(mockMedia).toHaveBeenCalledWith(
      { artist: 'Quantic', record: 'Mango', record_ref: 'TRU123' },
      expect.any(AbortSignal),
    );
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

    expect(mockMedia).toHaveBeenCalledWith({ record: 'XYZ9' }, expect.any(AbortSignal));
    expect(store.getState().record.mediaLinks).toEqual([link('x')]);
  });

  it('still searches media when Discogs fails', async () => {
    const store = makeStore();
    mockDiscogs.mockRejectedValue(new Error('Discogs search failed (500): boom'));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(searchRecord('Nova Dawn'));

    expect(store.getState().record.discogsError).toBe('Discogs search failed (500): boom');
    expect(mockMedia).toHaveBeenCalledWith({ record: 'Nova Dawn' }, expect.any(AbortSignal));
  });

  it('does nothing but clear for blank text', async () => {
    const store = makeStore();
    await store.dispatch(searchRecord('   '));
    expect(mockDiscogs).not.toHaveBeenCalled();
    expect(store.getState().record.query).toBe('');
  });

  it('selecting another Discogs result aborts the old media search and replaces its results', async () => {
    const store = makeStore();
    const first = release({ id: 1, title: 'First Album', artist: 'First Artist', catno: 'CAT1' });
    const second = release({ id: 2, title: 'Second Album', artist: 'Second Artist', catno: 'CAT2' });
    const pending = deferred<MediaSearchResponse>();
    mockDiscogs.mockResolvedValue(discogsRes([first, second]));
    mockMedia.mockResolvedValue(mediaRes([link('second result')]));
    mockMedia.mockReturnValueOnce(pending.promise);

    const initialSearch = store.dispatch(searchRecord('CAT1'));
    await Promise.resolve();

    const initialSignal = mockMedia.mock.calls[0][1]!;
    expect(store.getState().record.selectedDiscogsId).toBe(first.id);
    expect(initialSignal.aborted).toBe(false);

    await store.dispatch(selectDiscogsResult(second.id));

    expect(initialSignal.aborted).toBe(true);
    expect(mockMedia).toHaveBeenCalledTimes(2);
    expect(mockMedia.mock.calls[1][0]).toEqual({
      artist: 'Second Artist',
      record: 'Second Album',
      record_ref: 'CAT2',
    });
    expect(store.getState().record.selectedDiscogsId).toBe(second.id);
    expect(store.getState().record.mediaDiscogsId).toBe(second.id);

    pending.resolve(mediaRes([link('stale first result')]));
    await initialSearch;
    expect(store.getState().record.mediaLinks).toEqual([link('second result')]);
  });

  it('selecting the already active Discogs result does not restart its search', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([release(), release({ id: 2 })]));
    const pending = deferred<MediaSearchResponse>();
    mockMedia.mockReturnValueOnce(pending.promise);

    const initialSearch = store.dispatch(searchRecord('TRU123'));
    await Promise.resolve();
    const signal = mockMedia.mock.calls[0][1]!;

    await store.dispatch(selectDiscogsResult(1));

    expect(signal.aborted).toBe(false);
    expect(mockMedia).toHaveBeenCalledTimes(1);
    pending.resolve(mediaRes([]));
    await initialSearch;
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
  it('ignores a pending Discogs response from before a new scan', async () => {
    const store = makeStore();
    const previousDiscogs = deferred<DiscogsSearchResponse>();
    mockDiscogs.mockReturnValueOnce(previousDiscogs.promise);
    mockMedia.mockResolvedValue(mediaRes([]));
    const previousSearch = store.dispatch(searchRecord('OLD123'));

    const reading = deferred<OCRResponse>();
    mockOcr.mockReturnValueOnce(reading.promise);
    const scan = store.dispatch(scanAndSearch('file:///new.jpg'));
    previousDiscogs.resolve(discogsRes([release({ id: 8, title: 'Unrelated old result' })]));
    await previousSearch;
    expect(store.getState().record.discogsResults).toEqual([]);

    mockDiscogs.mockResolvedValueOnce(discogsRes([release({ id: 9, title: 'New scan result' })]));
    reading.resolve(ocrRes('NEW 123'));
    await scan;

    expect(store.getState().record.query).toBe('NEW 123');
    expect(store.getState().record.discogsResults.map((item) => item.title)).toEqual([
      'New scan result',
    ]);
  });

  it('reads the label and searches the best reading straight away', async () => {
    const store = makeStore();
    mockOcr.mockResolvedValue(ocrRes('TRU 123', 'TRU 128'));
    mockDiscogs.mockResolvedValue(discogsRes([release()]));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(scanAndSearch('file:///crop.jpg'));

    expect(mockOcr).toHaveBeenCalledWith('file:///crop.jpg', 'catno');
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

describe('searchTitleArtist', () => {
  it('found on Discogs: searches every platform with the release names', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([release({ artist: 'Moodymann', title: 'Silent Introduction' })]));
    mockMedia.mockResolvedValue(mediaRes([link('a')]));

    await store.dispatch(searchTitleArtist(' SILENT INTRODUCTION ', 'MOODYMANN'));

    expect(mockDiscogs).toHaveBeenCalledWith({ album: 'SILENT INTRODUCTION', artist: 'MOODYMANN' });
    expect(mockMedia).toHaveBeenCalledWith(
      { artist: 'Moodymann', record: 'Silent Introduction' },
      expect.any(AbortSignal),
    );
    const s = store.getState().record;
    expect(s.title).toBe('SILENT INTRODUCTION');
    expect(s.artist).toBe('MOODYMANN');
    expect(s.youtubeOnly).toBe(false);
  });

  it('not on Discogs: searches YouTube only, with the names as given', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([link('a')]));

    await store.dispatch(searchTitleArtist('Mango', 'Quantic'));

    expect(mockMedia).toHaveBeenCalledWith(
      { artist: 'Quantic', record: 'Mango', platforms: ['youtube'] },
      expect.any(AbortSignal),
    );
    expect(store.getState().record.youtubeOnly).toBe(true);
    expect(store.getState().record.mediaLinks).toEqual([link('a')]);
  });

  it('Discogs failing also falls back to YouTube', async () => {
    const store = makeStore();
    mockDiscogs.mockRejectedValue(new Error('down'));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(searchTitleArtist('Mango', ''));

    expect(mockDiscogs).toHaveBeenCalledWith({ album: 'Mango', artist: undefined });
    expect(mockMedia).toHaveBeenCalledWith(
      { artist: undefined, record: 'Mango', platforms: ['youtube'] },
      expect.any(AbortSignal),
    );
    expect(store.getState().record.discogsError).toBe('down');
  });

  it('artist alone is searched as the record text', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(searchTitleArtist('', 'Quantic'));

    expect(mockMedia).toHaveBeenCalledWith(
      { record: 'Quantic', platforms: ['youtube'] },
      expect.any(AbortSignal),
    );
  });

  it('does nothing when both fields are empty', async () => {
    const store = makeStore();
    await store.dispatch(searchTitleArtist(' ', ''));
    expect(mockDiscogs).not.toHaveBeenCalled();
  });
});

describe('title + artist scan', () => {
  it('reads the title, then the artist, then searches both', async () => {
    const store = makeStore();
    const title = deferred<OCRResponse>();
    mockOcr.mockImplementation((uri) =>
      uri === 'file:///title.jpg' ? title.promise : Promise.resolve(ocrRes('MOODYMANN')));
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([]));

    store.dispatch(scanTitle('file:///title.jpg'));
    expect(store.getState().capture.loading).toBe(true);
    const done = store.dispatch(scanArtistAndSearch('file:///artist.jpg'));
    title.resolve(ocrRes('SILENT INTRODUCTION', 'SILENT'));
    await done;

    expect(mockOcr).toHaveBeenCalledWith('file:///title.jpg', 'text');
    expect(mockOcr).toHaveBeenCalledWith('file:///artist.jpg', 'text');
    expect(mockDiscogs).toHaveBeenCalledWith({ album: 'SILENT INTRODUCTION', artist: 'MOODYMANN' });
    const { capture } = store.getState();
    expect(capture.imageUri).toBe('file:///title.jpg');
    expect(capture.artist.imageUri).toBe('file:///artist.jpg');
    expect(capture.artist.blocks[0].text).toBe('MOODYMANN');
  });

  it('skipping the artist searches the title alone', async () => {
    const store = makeStore();
    mockOcr.mockResolvedValue(ocrRes('MANGO'));
    mockDiscogs.mockResolvedValue(discogsRes([]));
    mockMedia.mockResolvedValue(mediaRes([]));

    store.dispatch(scanTitle('file:///title.jpg'));
    await store.dispatch(scanArtistAndSearch(null));

    expect(mockOcr).toHaveBeenCalledTimes(1);
    expect(mockDiscogs).toHaveBeenCalledWith({ album: 'MANGO', artist: undefined });
  });

  it('a failed read leaves the fields empty and does not search', async () => {
    const store = makeStore();
    mockOcr.mockRejectedValue(new Error('offline'));

    store.dispatch(scanTitle('file:///title.jpg'));
    await store.dispatch(scanArtistAndSearch('file:///artist.jpg'));

    expect(mockDiscogs).not.toHaveBeenCalled();
    const { capture } = store.getState();
    expect(capture.error).toBe('offline');
    expect(capture.artist.error).toBe('offline');
  });
});
