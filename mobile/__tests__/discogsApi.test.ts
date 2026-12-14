import { catnoVariants, DiscogsNotConfigured, searchDiscogs } from '../src/services/discogsApi';
import * as settings from '../src/services/settings';

jest.mock('expo-secure-store', () => ({}));

const mockFetch = jest.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

const json = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 300, status, json: async () => body } as Response);

/** Routes Discogs API paths to canned answers; records every URL asked. */
function discogs(routes: Record<string, (url: URL) => unknown>) {
  mockFetch.mockImplementation((url: string) => {
    const u = new URL(url);
    for (const [path, answer] of Object.entries(routes)) {
      if (u.pathname.startsWith(path)) {
        const body = answer(u);
        return typeof body === 'number' ? json({}, body) : json(body);
      }
    }
    return json({}, 404);
  });
}
const searched = () =>
  mockFetch.mock.calls.map(([u]) => new URL(u as string)).filter((u) => u.pathname === '/database/search');

beforeEach(() => {
  mockFetch.mockReset();
  jest.spyOn(settings, 'getKeys').mockReturnValue({ discogsToken: 'tok', youtubeApiKey: '' });
});

it('spells catalog numbers the other ways', () => {
  expect(catnoVariants('TRU123')).toEqual(['TRU 123', 'TRU-123']);
  expect(catnoVariants('TRU 123')).toEqual(['TRU123', 'TRU-123']);
  expect(catnoVariants('hello world')).toEqual([]);
});

it('needs a token, and says where to set it', async () => {
  jest.spyOn(settings, 'getKeys').mockReturnValue({ discogsToken: '', youtubeApiKey: '' });
  await expect(searchDiscogs({ q: 'x' })).rejects.toBeInstanceOf(DiscogsNotConfigured);
  expect(mockFetch).not.toHaveBeenCalled();
});

it('sends the token in a header, never in the URL', async () => {
  discogs({ '/database/search': () => ({ results: [] }) });
  await searchDiscogs({ q: 'Quantic' });
  const [url, init] = mockFetch.mock.calls[0];
  expect(url).not.toContain('tok');
  expect(init.headers.Authorization).toBe('Discogs token=tok');
  expect(init.headers['User-Agent']).toMatch(/^DiggerHelper/);
});

it('retries the catalog number spellings, then free text', async () => {
  discogs({ '/database/search': () => ({ results: [] }) });
  await searchDiscogs({ catno: 'TRU123', q: 'TRU123' });
  expect(searched().map((u) => u.searchParams.get('catno') ?? `q=${u.searchParams.get('q')}`)).toEqual([
    'TRU123', 'TRU 123', 'TRU-123', 'q=TRU123',
  ]);
});

it('completes each hit with its release detail and marketplace stats', async () => {
  discogs({
    '/database/search': () => ({ results: [{ id: 42, title: 'Quantic - Mango', cover_image: 'c.jpg', year: 2004 }] }),
    '/releases/42': () => ({
      title: 'Mango',
      year: 2004,
      artists: [{ name: 'Quantic' }, { name: 'Alice Russell' }],
      labels: [{ name: 'Tru Thoughts', catno: 'TRU123' }],
      formats: [{ name: 'Vinyl' }],
      tracklist: [{ position: 'A1', title: 'Mango', duration: '4:33' }],
    }),
    '/marketplace/stats/42': () => ({ num_for_sale: 3, lowest_price: { value: 12.5, currency: 'EUR' } }),
  });
  const { results, total } = await searchDiscogs({ q: 'mango' });
  expect(total).toBe(1);
  expect(results[0]).toEqual({
    id: 42,
    title: 'Mango',
    artist: 'Quantic & Alice Russell',
    year: '2004',
    label: 'Tru Thoughts',
    catno: 'TRU123',
    format: 'Vinyl',
    cover_image: 'c.jpg',
    resource_url: 'https://www.discogs.com/release/42',
    tracklist: [{ position: 'A1', title: 'Mango', duration: '4:33' }],
    price_stats: { currency: 'EUR', num_for_sale: 3, lowest: 12.5 },
  });
});

it('keeps a hit whose detail and stats fail', async () => {
  discogs({
    '/database/search': () => ({ results: [{ id: 7, title: 'Hit', label: ['Lbl'], catno: 'X1' }] }),
    '/releases/7': () => 500,
    '/marketplace/stats/7': () => 500,
  });
  const { results } = await searchDiscogs({ q: 'hit' });
  expect(results[0]).toMatchObject({ id: 7, title: 'Hit', label: 'Lbl', catno: 'X1', price_stats: undefined });
});

it.each([
  [401, /token/],
  [429, /rate limit/],
])('explains a %i', async (status, message) => {
  discogs({ '/database/search': () => status });
  await expect(searchDiscogs({ q: 'x' })).rejects.toThrow(message);
});
