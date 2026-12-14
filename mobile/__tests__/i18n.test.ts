import { readdirSync } from 'fs';
import { join } from 'path';

import { getLanguage, isRtl, LANGUAGES, matchLanguage, setLanguage, t, tCount } from '../src/i18n';
import { searchStatus } from '../src/utils/searchStatus';

afterEach(() => setLanguage('en'));

test('English is the default and fills parameters', () => {
  expect(getLanguage()).toBe('en');
  expect(t('prompt.step', { n: 2 })).toBe('Step 2 of 2');
  expect(t('error.failed', { service: 'Discogs', status: 500 })).toBe('Discogs failed (500).');
});

test('every language file is registered, and only those', () => {
  const files = readdirSync(join(__dirname, '../src/i18n/locales')).map((f) => f.replace(/\.ts$/, ''));
  expect(Object.keys(LANGUAGES).sort()).toEqual(files.sort());
});

test('the native texts (locales/native.json) match the language files: npm run i18n:native', () => {
  const native = require('../locales/native.json') as Record<string, { ios: { NSCameraUsageDescription: string } }>;
  expect(Object.keys(native).sort()).toEqual(Object.keys(LANGUAGES).sort());
  for (const [code, info] of Object.entries(LANGUAGES)) {
    expect([code, native[code].ios.NSCameraUsageDescription]).toEqual([code, info.texts['native.cameraPermission']]);
  }
});

test('phone locales map to the app languages', () => {
  expect(matchLanguage('fr-BE')).toBe('fr');
  expect(matchLanguage('zh-Hant-TW')).toBe('zh-Hant');
  expect(matchLanguage('zh-HK')).toBe('zh-Hant');
  expect(matchLanguage('zh-CN')).toBe('zh-Hans');
  expect(matchLanguage('nb-NO')).toBe('nb');
  expect(matchLanguage('no')).toBe('nb');
  expect(matchLanguage('pt-PT')).toBe('pt');
  expect(matchLanguage('xx-YY')).toBeNull();
});

test('Arabic, Hebrew, Persian and Urdu are right to left', () => {
  expect(['ar', 'he', 'fa', 'ur'].every((code) => isRtl(code as never))).toBe(true);
  expect(isRtl('en')).toBe(false);
});

test('switching language changes the texts', () => {
  setLanguage('fr');
  expect(t('capture.torch')).toBe('Lampe');
  expect(searchStatus({
    query: 'X', discogsLoading: false, discogsError: null, discogsCount: 1,
    mediaLoading: false, mediaError: null, mediaCount: 2,
  }).message).toBe('Prêt. 1 disque · 2 liens.');
});

test('counts follow the plural rules of each language', () => {
  expect(tCount('count.release', 0)).toBe('0 releases');
  expect(tCount('count.release', 1)).toBe('1 release');
  expect(tCount('count.release', 1200)).toBe('1,200 releases');
  setLanguage('fr');
  expect(tCount('count.release', 0)).toBe('0 disque');
  expect(tCount('count.link', 3)).toBe('3 liens');
  setLanguage('ru');
  const ru = LANGUAGES.ru.texts as Record<string, string>;
  expect(tCount('count.link', 3)).toBe(ru['count.link.few'].replace('{n}', '3'));
  expect(tCount('count.link', 5)).toBe(ru['count.link.many'].replace('{n}', '5'));
  setLanguage('ar');
  const ar = LANGUAGES.ar.texts as Record<string, string>;
  expect(tCount('count.link', 2)).toBe(ar['count.link.two'].replace('{n}', (2).toLocaleString('ar')));
});
