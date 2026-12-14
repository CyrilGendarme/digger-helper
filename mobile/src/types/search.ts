export type Platform = 'youtube' | 'soundcloud' | 'bandcamp';

export interface MediaLink {
  platform: Platform;
  title: string;
  url: string;
  thumbnail?: string;
  duration?: string;
  channel?: string;
  price?: string;
  /** A link to the platform's search page (opens in the browser, not the player). */
  search?: boolean;
}

export interface MediaSearchResponse {
  links: MediaLink[];
}
