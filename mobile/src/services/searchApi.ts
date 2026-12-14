/**
 * Where to listen: searched from the phone.
 *
 * - YouTube: the YouTube Data API v3 when a key is set (Settings), playable in
 *   the app. Without a key, or if the API fails: a link to YouTube's search page.
 * - SoundCloud and Bandcamp: links to their search pages, opened in the browser.
 *   Neither has a public search API open to new apps, and Bandcamp challenges
 *   automated requests: the app does not scrape them.
 */
import { getJson, HttpError } from './http';
import { getKeys } from './settings';
import type { MediaLink, MediaSearchResponse, Platform } from '../types/search';

export const PLATFORMS: Platform[] = ['youtube', 'soundcloud', 'bandcamp'];

export interface MediaSearchQuery {
  /** Optional: without it the record text is searched alone. */
  artist?: string;
  record: string;
  record_ref?: string;
  limit?: number;
  /** Only these platforms (default: all). */
  platforms?: Platform[];
}

const normalize = (text?: string) => (text ?? '').split(/\s+/).filter(Boolean).join(' ');

/** Typical catalog refs (AUS167, ABC-123, K7-001) hurt search recall. */
const isCatalogToken = (token: string) => /^[A-Za-z]{2,}-?\d+[A-Za-z0-9]*$/.test(token);

/** The query, then broader fallbacks: without catalog refs, then the first two words. */
export function queryCandidates(query: string): string[] {
  const cleaned = normalize(query);
  if (!cleaned) return [];
  const tokens = cleaned.split(' ');
  const candidates = [cleaned];
  const withoutCatalog = tokens.filter((t) => !isCatalogToken(t)).join(' ');
  if (withoutCatalog && !candidates.includes(withoutCatalog)) candidates.push(withoutCatalog);
  if (tokens.length >= 3) {
    const prefix = tokens.slice(0, 2).join(' ');
    if (!candidates.includes(prefix)) candidates.push(prefix);
  }
  return candidates;
}

/** Artist and title, as typed on a site's search page ("Various" is no artist). */
export function siteQuery(query: MediaSearchQuery): string {
  const artist = /^various( artists)?$/i.test(normalize(query.artist)) ? '' : normalize(query.artist);
  const text = normalize([artist, query.record].join(' '));
  return text || normalize(query.record_ref);
}

export function searchLink(platform: Platform, text: string): MediaLink {
  const q = encodeURIComponent(text);
  const url = {
    youtube: `https://www.youtube.com/results?search_query=${q}`,
    soundcloud: `https://soundcloud.com/search/sounds?q=${q}`,
    bandcamp: `https://bandcamp.com/search?q=${q}&item_type=a`,
  }[platform];
  const label = { youtube: 'YouTube', soundcloud: 'SoundCloud', bandcamp: 'Bandcamp' }[platform];
  return { platform, title: `Search “${text}” on ${label}`, url, search: true };
}

interface YoutubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: Record<string, { url?: string } | undefined>;
  };
}

/** HTML entities the Data API leaves in titles ("Rock &amp; Roll"). */
const decodeEntities = (s: string) =>
  s.replace(/&(amp|quot|#39|lt|gt);/g, (_, e: string) => ({ amp: '&', quot: '"', '#39': "'", lt: '<', gt: '>' })[e] ?? _);

export async function searchYoutubeApi(
  query: string,
  limit: number,
  apiKey: string,
  signal?: AbortSignal,
): Promise<MediaLink[]> {
  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    maxResults: String(limit),
    key: apiKey,
  });
  let data: { items?: YoutubeSearchItem[] };
  try {
    data = await getJson(`https://www.googleapis.com/youtube/v3/search?${params}`, 'YouTube', { signal });
  } catch (e) {
    if (e instanceof HttpError && (e.status === 400 || e.status === 403)) {
      throw new Error('YouTube refused the API key, or its daily quota is used up: check it in Settings.');
    }
    throw e;
  }
  const seen = new Set<string>();
  const links: MediaLink[] = [];
  for (const item of data.items ?? []) {
    const id = item.id?.videoId;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const thumbs = item.snippet?.thumbnails ?? {};
    links.push({
      platform: 'youtube',
      title: decodeEntities(item.snippet?.title ?? ''),
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnail: thumbs.medium?.url ?? thumbs.default?.url,
      channel: item.snippet?.channelTitle,
    });
  }
  return links.slice(0, limit);
}

async function youtubeLinks(query: MediaSearchQuery, signal?: AbortSignal): Promise<MediaLink[]> {
  const apiKey = getKeys().youtubeApiKey;
  const full = normalize([query.artist, query.record, query.record_ref].join(' '));
  const fallback = [searchLink('youtube', siteQuery(query) || full)];
  if (!apiKey) return fallback;
  for (const candidate of queryCandidates(full)) {
    const links = await searchYoutubeApi(candidate, query.limit ?? 5, apiKey, signal);
    if (links.length) return links;
  }
  return fallback;
}

export async function searchMedia(query: MediaSearchQuery, signal?: AbortSignal): Promise<MediaSearchResponse> {
  const wanted = query.platforms?.length ? query.platforms : PLATFORMS;
  const text = siteQuery(query);
  if (!text) return { links: [] };

  const links: MediaLink[] = [];
  if (wanted.includes('youtube')) {
    try {
      links.push(...(await youtubeLinks(query, signal)));
    } catch (e) {
      if (signal?.aborted) throw e;
      // A bad key or a used-up quota still leaves the search page.
      console.warn('[youtube]', e instanceof Error ? e.message : e);
      links.push(searchLink('youtube', text));
    }
  }
  if (wanted.includes('soundcloud')) links.push(searchLink('soundcloud', text));
  if (wanted.includes('bandcamp')) links.push(searchLink('bandcamp', text));
  return { links };
}
