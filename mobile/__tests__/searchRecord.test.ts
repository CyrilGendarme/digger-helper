import { configureStore } from '@reduxjs/toolkit';

import recordReducer from '../src/store/slices/recordSlice';
import { searchRecord } from '../src/store/searchRecord';
import { searchDiscogs } from '../src/services/discogsApi';
import { searchMedia } from '../src/services/searchApi';
import type { DiscogsResult, DiscogsSearchResponse } from '../src/types/record';
import type { MediaLink, MediaSearchResponse } from '../src/types/search';

jest.mock('../src/services/discogsApi', () => ({ searchDiscogs: jest.fn() }));
jest.mock('../src/services/searchApi', () => ({ searchMedia: jest.fn() }));

const mockDiscogs = searchDiscogs as jest.MockedFunction<typeof searchDiscogs>;
const mockMedia = searchMedia as jest.MockedFunction<typeof searchMedia>;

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

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function makeStore() {
  return configureStore({ reducer: { record: recordReducer } });
}

beforeEach(() => {
  mockDiscogs.mockReset();
  mockMedia.mockReset();
});

describe('searchRecord', () => {
  it('uses the first Discogs result to build the media query', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([release({ artist: 'Quantic', title: 'Mango' })]));
    mockMedia.mockResolvedValue(mediaRes([link('a')]));

    await store.dispatch(searchRecord({ record_ref: 'TRU123' }));

    expect(mockDiscogs).toHaveBeenCalledWith({ artist: undefined, album: undefined, catno: 'TRU123' });
    expect(mockMedia).toHaveBeenCalledWith({ artist: 'Quantic', record: 'Mango', record_ref: 'TRU123' });
    const s = store.getState().record;
    expect(s.discogsResults).toHaveLength(1);
    expect(s.mediaLinks).toEqual([link('a')]);
    expect(s.discogsLoading).toBe(false);
    expect(s.mediaLoading).toBe(false);
  });

  it('falls back to the typed fields when Discogs fails', async () => {
    const store = makeStore();
    mockDiscogs.mockRejectedValue(new Error('Discogs search failed (500): boom'));
    mockMedia.mockResolvedValue(mediaRes([]));

    await store.dispatch(searchRecord({ artist_name: 'Nova', album_name: 'Dawn' }));

    expect(store.getState().record.discogsError).toBe('Discogs search failed (500): boom');
    expect(mockMedia).toHaveBeenCalledWith({ artist: 'Nova', record: 'Dawn', record_ref: undefined });
  });

  it('skips the media search when there is no artist to search with', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValue(discogsRes([]));

    await store.dispatch(searchRecord({ record_ref: 'XYZ9' }));

    expect(mockMedia).not.toHaveBeenCalled();
    expect(store.getState().record.mediaLoading).toBe(false);
  });

  it('clears the previous record’s results before a new search', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValueOnce(discogsRes([release()]));
    mockMedia.mockResolvedValueOnce(mediaRes([link('old')]));
    await store.dispatch(searchRecord({ artist_name: 'Quantic', album_name: 'Mango' }));
    expect(store.getState().record.mediaLinks).toHaveLength(1);

    // Second search: Discogs finds nothing and there is no artist → no media search.
    mockDiscogs.mockResolvedValueOnce(discogsRes([]));
    await store.dispatch(searchRecord({ record_ref: 'XYZ9' }));

    const s = store.getState().record;
    expect(s.discogsResults).toEqual([]);
    expect(s.mediaLinks).toEqual([]);
  });

  it('shows no stale results while the new search is loading', async () => {
    const store = makeStore();
    mockDiscogs.mockResolvedValueOnce(discogsRes([release()]));
    mockMedia.mockResolvedValueOnce(mediaRes([link('old')]));
    await store.dispatch(searchRecord({ artist_name: 'Quantic', album_name: 'Mango' }));

    const pending = deferred<DiscogsSearchResponse>();
    mockDiscogs.mockReturnValueOnce(pending.promise);
    const running = store.dispatch(searchRecord({ artist_name: 'Other' }));

    const s = store.getState().record;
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
    const first = store.dispatch(searchRecord({ artist_name: 'First', album_name: 'One' }));

    mockDiscogs.mockResolvedValueOnce(discogsRes([release({ id: 2, title: 'Two', artist: 'Second' })]));
    mockMedia.mockResolvedValueOnce(mediaRes([link('second')]));
    await store.dispatch(searchRecord({ artist_name: 'Second', album_name: 'Two' }));

    // The first search's Discogs response arrives late.
    slow.resolve(discogsRes([release({ id: 1, title: 'One', artist: 'First' })]));
    await first;

    const s = store.getState().record;
    expect(s.discogsResults.map((r) => r.id)).toEqual([2]);
    expect(s.mediaLinks).toEqual([link('second')]);
    expect(mockMedia).toHaveBeenCalledTimes(1);
  });
});
