import { apiRequest } from './api';
import { MediaSearchResponse, Platform } from '../types/search';

export interface MediaSearchQuery {
  /** Optional: without it the record text is searched alone. */
  artist?: string;
  record: string;
  record_ref?: string;
  limit?: number;
  /** Only these platforms (default: all). */
  platforms?: Platform[];
}

export async function searchMedia(
  query: MediaSearchQuery,
  signal?: AbortSignal,
): Promise<MediaSearchResponse> {
  const params = new URLSearchParams();
  if (query.artist) params.set('artist', query.artist);
  params.set('record', query.record);
  if (query.record_ref) params.set('record_ref', query.record_ref);
  params.set('limit', String(query.limit ?? 5));
  if (query.platforms?.length) params.set('platforms', query.platforms.join(','));

  return apiRequest<MediaSearchResponse>(`/search/media?${params.toString()}`, 'Media search', { signal });
}
