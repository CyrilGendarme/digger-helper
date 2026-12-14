import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store', () => {
  const data: Record<string, string> = {};
  return {
    getItemAsync: jest.fn(async (k: string) => data[k] ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => {
      data[k] = v;
    }),
    deleteItemAsync: jest.fn(async (k: string) => {
      delete data[k];
    }),
  };
});

function load(env: Record<string, string> = {}) {
  let mod!: typeof import('../src/services/settings');
  const saved = { ...process.env };
  Object.assign(process.env, env);
  jest.isolateModules(() => {
    mod = require('../src/services/settings');
  });
  process.env = saved;
  return mod;
}

it('keeps keys in secure storage and reads them back', async () => {
  const s = load();
  await s.saveKeys({ discogsToken: ' tok ', youtubeApiKey: '' });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('discogs_token', 'tok');
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('youtube_api_key');
  expect(await load().loadKeys()).toEqual({ discogsToken: 'tok', youtubeApiKey: '' });
});

it('in development, falls back to the local keys when nothing is saved', async () => {
  const s = load({ EXPO_PUBLIC_YOUTUBE_API_KEY: 'local-key' });
  await s.saveKeys({ discogsToken: '', youtubeApiKey: '' });
  expect(await s.loadKeys()).toEqual({ discogsToken: '', youtubeApiKey: 'local-key' });
  expect(s.getStoredKeys()).toEqual({ discogsToken: '', youtubeApiKey: '' });
  expect(s.usingDevDefault()).toEqual({ discogsToken: false, youtubeApiKey: true });
});

it('a saved key wins over the local one', async () => {
  const s = load({ EXPO_PUBLIC_YOUTUBE_API_KEY: 'local-key' });
  await s.saveKeys({ discogsToken: '', youtubeApiKey: 'mine' });
  expect(s.getKeys().youtubeApiKey).toBe('mine');
  expect(s.usingDevDefault().youtubeApiKey).toBe(false);
});

it('outside development, ignores the local keys', async () => {
  const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
  (globalThis as { __DEV__?: boolean }).__DEV__ = false;
  try {
    const s = load({ EXPO_PUBLIC_DISCOGS_TOKEN: 'local-token' });
    await s.saveKeys({ discogsToken: '', youtubeApiKey: '' });
    expect(await s.loadKeys()).toEqual({ discogsToken: '', youtubeApiKey: '' });
  } finally {
    (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
  }
});
