import Constants from 'expo-constants';

import type { Platform } from '../types/search';

/** Extract the YouTube video ID from any youtube.com or youtu.be URL. */
export function youtubeVideoId(url: string): string | null {
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /embed\/([A-Za-z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

/** Build an embed URL suitable for the in-app WebView player. */
export function buildEmbedUrl(url: string, platform: Platform): string {
  if (platform === 'youtube') {
    const id = youtubeVideoId(url);
    if (id) {
      return (
        `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&fs=1` +
        `&origin=${encodeURIComponent(PLAYER_REFERRER)}`
      );
    }
  }
  if (platform === 'soundcloud') {
    return (
      `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}` +
      '&color=%23ff5500&auto_play=true&show_artwork=true&visual=true'
    );
  }
  return url;
}

/**
 * Who is embedding the player, sent as the Referer of the embed page. YouTube
 * refuses embeds that do not identify themselves ("Error 153: video player
 * configuration error"); for an app without a website, YouTube asks for an
 * https URL made from the app's identifier.
 */
export const PLAYER_REFERRER = `https://${
  Constants.expoConfig?.android?.package ?? Constants.expoConfig?.ios?.bundleIdentifier ?? 'io.github.cyrilgendarme.diggerhelper'
}`;

/** WebView source for the in-app player: the embed URL, identified for YouTube. */
export function playerSource(url: string, platform: Platform): { uri: string; headers?: Record<string, string> } {
  const uri = buildEmbedUrl(url, platform);
  return platform === 'youtube' ? { uri, headers: { Referer: PLAYER_REFERRER } } : { uri };
}

/** Sites the player WebView may navigate within; anything else opens externally. */
const PLAYER_HOSTS = ['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'soundcloud.com'];

function hostnameOf(url: string): string | null {
  // Plain parsing rather than `new URL`, whose hostname is not implemented on
  // older React Native runtimes.
  const m = url.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^:/?#]+)/i);
  return m ? m[1].toLowerCase() : null;
}

/**
 * Whether the player WebView may load `url` itself. Matches on the real
 * hostname (a domain or one of its subdomains), so URLs that merely mention an
 * allowed domain in a path or query string are not let through.
 */
export function isPlayerUrlAllowed(url: string): boolean {
  if (url.startsWith('about:')) return true;
  const host = hostnameOf(url);
  if (!host) return false;
  return PLAYER_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}
