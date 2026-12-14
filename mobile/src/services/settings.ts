/**
 * API keys the app uses, kept on the device (keychain / keystore).
 *
 * - Discogs personal access token: needed for Discogs search
 *   (https://www.discogs.com/settings/developers).
 * - YouTube Data API key: optional. Without it, the app links to a YouTube search.
 *
 * Development only (Expo Go, dev client): when nothing is saved, the developer's
 * own keys from mobile/.env (EXPO_PUBLIC_DISCOGS_TOKEN, EXPO_PUBLIC_YOUTUBE_API_KEY)
 * are used. Release bundles (__DEV__ false) drop them: their users set their own.
 */
import * as SecureStore from 'expo-secure-store';

export interface Keys {
  discogsToken: string;
  youtubeApiKey: string;
}

const STORAGE: Record<keyof Keys, string> = {
  discogsToken: 'discogs_token',
  youtubeApiKey: 'youtube_api_key',
};

const EMPTY: Keys = { discogsToken: '', youtubeApiKey: '' };

/**
 * The developer's keys from mobile/.env. The test is on __DEV__ itself, so a
 * release bundle (__DEV__ false) drops the branch, and the keys with it.
 */
const DEFAULTS: Keys = __DEV__
  ? {
      discogsToken: (process.env.EXPO_PUBLIC_DISCOGS_TOKEN ?? '').trim(),
      youtubeApiKey: (process.env.EXPO_PUBLIC_YOUTUBE_API_KEY ?? '').trim(),
    }
  : EMPTY;

let stored: Keys = { ...EMPTY };
let current: Keys = { ...DEFAULTS };

/** The keys in use now: saved in Settings, else the development defaults. */
export function getKeys(): Keys {
  return current;
}

/** The keys saved in Settings (what the Settings fields show). */
export function getStoredKeys(): Keys {
  return stored;
}

/** Which keys come from the development defaults (nothing saved for them). */
export function usingDevDefault(): Record<keyof Keys, boolean> {
  return {
    discogsToken: !stored.discogsToken && !!DEFAULTS.discogsToken,
    youtubeApiKey: !stored.youtubeApiKey && !!DEFAULTS.youtubeApiKey,
  };
}

function merge(saved: Keys): Keys {
  stored = saved;
  current = {
    discogsToken: saved.discogsToken || DEFAULTS.discogsToken,
    youtubeApiKey: saved.youtubeApiKey || DEFAULTS.youtubeApiKey,
  };
  return current;
}

/** At startup: read the stored keys. Never throws. */
export async function loadKeys(): Promise<Keys> {
  const saved = { ...EMPTY };
  for (const name of Object.keys(STORAGE) as (keyof Keys)[]) {
    try {
      saved[name] = (await SecureStore.getItemAsync(STORAGE[name])) ?? '';
    } catch {
      // Unreadable keychain entry: treat as not saved.
    }
  }
  return merge(saved);
}

/** Save the keys; an empty value removes the saved one (back to the development default). */
export async function saveKeys(keys: Keys): Promise<Keys> {
  const saved = { ...EMPTY };
  for (const name of Object.keys(STORAGE) as (keyof Keys)[]) {
    const value = keys[name].trim();
    if (value) {
      await SecureStore.setItemAsync(STORAGE[name], value);
      saved[name] = value;
    } else {
      await SecureStore.deleteItemAsync(STORAGE[name]);
    }
  }
  return merge(saved);
}
