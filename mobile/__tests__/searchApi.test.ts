import { queryCandidates, searchMedia, siteQuery } from '../src/services/searchApi';
import * as settings from '../src/services/settings';

jest.mock('expo-secure-store', () => ({}));

const mockFetch = jest.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;
const json = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 300, status, json: async () => body } as Response);

const keys = (youtubeApiKey: string) =>
  jest.spyOn(settings, 'getKeys').mockReturnValue({ discogsToken: '', youtubeApiKey });

const video = (id: string, title: string) => ({
  id: { videoId: id },
  snippet: { title, channelTitle: 'Chan', thumbnails: { medium: { url: `https://i/${id}.jpg` } } },
});

beforeEach(() => {
  mockFetch.mockReset();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

it('builds broader fallback queries', () => {
  expect(queryCandidates('Quantic Mango TRU123')).toEqual(['Quantic Mango TRU123', 'Quantic Mango']);
  expect(queryCandidates('  ')).toEqual([]);
});

it('drops "Various" as an artist on search pages', () => {
  expect(siteQuery({ artist: 'Various Artists', record: 'Mango' })).toBe('Mango');
  expect(siteQuery({ artist: 'Quantic', record: 'Mango' })).toBe('Quantic Mango');
});

it('without a YouTube key: search links only, no request', async () => {
  keys('');
  const { links } = await searchMedia({ artist: 'Quantic', record: 'Mango' });
  expect(mockFetch).not.toHaveBeenCalled();
  expect(links.map((l) => [l.platform, l.search, l.url])).toEqual([
    ['youtube', true, 'https://www.youtube.com/results?search_query=Quantic%20Mango'],
    ['soundcloud', true, 'https://soundcloud.com/search/sounds?q=Quantic%20Mango'],
    ['bandcamp', true, 'https://bandcamp.com/search?q=Quantic%20Mango&item_type=a'],
  ]);
});

it('with a key: playable YouTube results, broader query when the first finds nothing', async () => {
  keys('yt-key');
  mockFetch
    .mockImplementationOnce(() => json({ items: [] }))
    .mockImplementationOnce(() => json({ items: [video('a', 'Rock &amp; Roll'), video('a', 'dup'), video('b', 'B')] }));
  const { links } = await searchMedia({ artist: 'Quantic', record: 'Mango', record_ref: 'TRU123', platforms: ['youtube'] });
  const asked = mockFetch.mock.calls.map(([u]) => new URL(u as string).searchParams.get('q'));
  expect(asked).toEqual(['Quantic Mango TRU123', 'Quantic Mango']);
  expect(links).toEqual([
    { platform: 'youtube', title: 'Rock & Roll', url: 'https://www.youtube.com/watch?v=a', thumbnail: 'https://i/a.jpg', channel: 'Chan' },
    { platform: 'youtube', title: 'B', url: 'https://www.youtube.com/watch?v=b', thumbnail: 'https://i/b.jpg', channel: 'Chan' },
  ]);
});

it('a refused key or used-up quota falls back to the search link', async () => {
  keys('bad');
  mockFetch.mockImplementation(() => json({}, 403));
  const { links } = await searchMedia({ record: 'Mango', platforms: ['youtube'] });
  expect(links).toEqual([expect.objectContaining({ platform: 'youtube', search: true })]);
});

it('a cancelled search stays cancelled', async () => {
  keys('yt-key');
  const controller = new AbortController();
  mockFetch.mockImplementation((_u: string, init: RequestInit) => {
    controller.abort();
    return Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
  });
  await expect(searchMedia({ record: 'Mango' }, controller.signal)).rejects.toThrow('aborted');
});
