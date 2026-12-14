jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'xh' }, { languageCode: 'fr' }] }));

import { applyPreferences, defaultPreferences, parsePreferences } from '../src/services/preferences';
import { moreAppsUrl, POPURI_URL } from '../src/services/about';
import { colors } from '../src/theme';
import { getLanguage, setLanguage } from '../src/i18n';

afterEach(() => {
  applyPreferences({ theme: 'dark', contrast: 'normal', language: 'en' });
  setLanguage('en');
});

test('defaults: night theme, normal contrast, the phone’s first known language', () => {
  expect(defaultPreferences()).toEqual({ theme: 'dark', contrast: 'normal', language: 'fr' });
});

test('saved values are kept, invalid or missing ones fall back to the defaults', () => {
  expect(parsePreferences('{"theme":"light","contrast":"high","language":"en"}'))
    .toEqual({ theme: 'light', contrast: 'high', language: 'en' });
  expect(parsePreferences('{"theme":"pink","language":"xx"}'))
    .toEqual({ theme: 'dark', contrast: 'normal', language: 'fr' });
  expect(parsePreferences('not json')).toEqual(defaultPreferences());
  expect(parsePreferences(null)).toEqual(defaultPreferences());
});

test('applying preferences sets the palette and the language', () => {
  applyPreferences({ theme: 'light', contrast: 'normal', language: 'fr' });
  expect(colors.bg).not.toBe('#111111');
  expect(getLanguage()).toBe('fr');
});

test('more apps: the store page when set, popuri.fm otherwise', () => {
  const saved = { ...process.env };
  delete process.env.EXPO_PUBLIC_MORE_APPS_IOS;
  process.env.EXPO_PUBLIC_MORE_APPS_ANDROID = 'https://play.google.com/store/apps/dev?id=1';
  expect(moreAppsUrl('android')).toBe('https://play.google.com/store/apps/dev?id=1');
  expect(moreAppsUrl('ios')).toBe(POPURI_URL);
  process.env = saved;
});
