/**
 * Discogs search, straight from the phone (REST API, personal access token).
 *
 *   GET https://api.discogs.com/database/search?artist=…&release_title=…&type=release
 *
 * 1. Field search (artist, release title, catalog number).
 * 2. No result with a catalog number: the other spellings (TRU123 / TRU 123 / TRU-123).
 * 3. Still nothing: free text (what was typed, or the fields joined).
 * Each result is completed with the release detail (tracklist, label) and its
 * marketplace stats. Discogs allows 60 requests a minute per token.
 */
import { getJson, HttpError } from './http';
import { getKeys } from './settings';
import type { DiscogsResult, DiscogsSearchResponse, DiscogsTrack, PriceStats } from '../types/record';

const BASE = 'https://api.discogs.com';
const USER_AGENT = 'DiggerHelper/1.0 +https://github.com/CyrilGendarme/digger-helper';

export interface DiscogsQuery {
  /** Free text: searched as-is, or as the fallback. */
  q?: string;
  artist?: string;
  album?: string;
  catno?: string;
  limit?: number;
}

export class DiscogsNotConfigured extends Error {
  constructor() {
    super('Add your Discogs token in Settings to search Discogs.');
    this.name = 'DiscogsNotConfigured';
  }
}

type Json = Record<string, unknown>;

function authHeaders(): Record<string, string> {
  const token = getKeys().discogsToken;
  if (!token) throw new DiscogsNotConfigured();
  return { 'User-Agent': USER_AGENT, Authorization: `Discogs token=${token}` };
}

async function get(path: string, params?: Record<string, string | number>, timeoutMs?: number): Promise<Json> {
  const query = params
    ? '?' + Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&')
    : '';
  try {
    return await getJson<Json>(`${BASE}${path}${query}`, 'Discogs', { headers: authHeaders() }, timeoutMs);
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      throw new Error('Discogs refused the token: check it in Settings.');
    }
    if (e instanceof HttpError && e.status === 429) {
      throw new Error('Discogs rate limit reached: wait a minute and try again.');
    }
    throw e;
  }
}

/** Other common spellings of a catalog number: "TRU123" ↔ "TRU 123" ↔ "TRU-123". */
export function catnoVariants(catno: string): string[] {
  const m = /^\s*([A-Za-z]+)\s*[-\s]?\s*([0-9][A-Za-z0-9]*)\s*$/.exec(catno);
  if (!m) return [];
  const [, prefix, number] = m;
  const original = catno.trim();
  return [`${prefix}${number}`, `${prefix} ${number}`, `${prefix}-${number}`].filter((v) => v !== original);
}

const str = (v: unknown): string | undefined => {
  if (v === null || v === undefined) return undefined;
  const s = String(v).trim();
  return s || undefined;
};
const arr = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

async function searchRaw(params: Record<string, string>, limit: number): Promise<Json[]> {
  const data = await get('/database/search', { type: 'release', per_page: limit, page: 1, ...params });
  return arr(data.results).slice(0, limit);
}

export async function fetchPriceStats(releaseId: number): Promise<PriceStats | undefined> {
  let data: Json;
  try {
    data = await get(`/marketplace/stats/${releaseId}`, { curr_abbr: 'EUR' }, 10_000);
  } catch {
    return undefined; // prices are a bonus: never fail the search for them
  }
  const lowestRaw = data.lowest_price;
  let lowest: number | undefined;
  let currency: string | undefined;
  if (lowestRaw && typeof lowestRaw === 'object') {
    const value = (lowestRaw as Json).value;
    lowest = value === null || value === undefined ? undefined : Number(value);
    currency = str((lowestRaw as Json).currency);
  } else if (lowestRaw !== null && lowestRaw !== undefined) {
    lowest = Number(lowestRaw);
  }
  const numForSale = data.num_for_sale === null || data.num_for_sale === undefined ? undefined : Number(data.num_for_sale);
  if (numForSale === undefined && lowest === undefined) return undefined;
  return { currency, num_for_sale: numForSale, lowest };
}

/** A search hit completed with its release detail and marketplace stats. */
export async function parseResult(item: Json): Promise<DiscogsResult | null> {
  const id = Number(item.id);
  if (!id) return null;

  let detail: Json = item;
  try {
    detail = await get(`/releases/${id}`);
  } catch {
    // Fall back to the search hit's own data.
  }

  const tracklist: DiscogsTrack[] = arr(detail.tracklist).map((t) => ({
    position: str(t.position),
    title: String(t.title ?? ''),
    duration: str(t.duration),
  }));

  const labels = (Array.isArray(detail.labels) && detail.labels.length ? detail.labels : item.label) as unknown;
  let label: string | undefined;
  let catno: string | undefined;
  if (Array.isArray(labels) && labels.length && typeof labels[0] === 'object') {
    label = str((labels[0] as Json).name);
    catno = str((labels[0] as Json).catno);
  } else if (Array.isArray(labels) && labels.length && typeof labels[0] === 'string') {
    label = labels[0] as string;
    catno = str(item.catno);
  } else {
    catno = str(item.catno);
  }

  const formats = arr(detail.formats).length ? arr(detail.formats) : arr(item.formats);
  const format = formats.length ? str(formats[0].name) : undefined;

  const artists = arr(detail.artists);
  let artist: string | undefined;
  if (artists.length) {
    artist = artists.map((a) => String(a.name ?? '')).join(' & ').trim() || undefined;
  } else {
    const raw = item.artist ?? item.artists;
    artist = Array.isArray(raw) ? raw.join(' & ') : str(raw);
  }

  return {
    id,
    title: str(detail.title ?? item.title) ?? '',
    artist,
    year: str(detail.year || item.year || ''),
    label,
    catno,
    format,
    cover_image: str(item.cover_image ?? item.thumb),
    resource_url: `https://www.discogs.com/release/${id}`,
    tracklist,
    price_stats: await fetchPriceStats(id),
  };
}

export async function searchDiscogs(query: DiscogsQuery): Promise<DiscogsSearchResponse> {
  const limit = query.limit ?? 5;
  const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  const artist = clean(query.artist);
  const album = clean(query.album);
  const catno = clean(query.catno);
  const q = clean(query.q);
  if (!getKeys().discogsToken) throw new DiscogsNotConfigured();

  const params: Record<string, string> = {};
  if (artist) params.artist = artist;
  if (album) params.release_title = album;
  if (catno) params.catno = catno;

  let raw: Json[] = [];
  if (Object.keys(params).length) {
    raw = await searchRaw(params, limit);
    if (!raw.length && catno) {
      for (const variant of catnoVariants(catno)) {
        raw = await searchRaw({ ...params, catno: variant }, limit);
        if (raw.length) break;
      }
    }
  }
  if (!raw.length) {
    const text = q ?? [artist, album, catno].filter(Boolean).join(' ');
    if (text) raw = await searchRaw({ q: text }, limit);
  }

  const parsed = await Promise.all(raw.map(parseResult));
  const results = parsed.filter((r): r is DiscogsResult => r !== null);
  return { results, total: results.length };
}
