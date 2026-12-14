/**
 * Every language file in src/i18n/locales: all keys, the same {parameters},
 * and every plural form the language needs (CLDR, from Intl.PluralRules).
 */
import { readdirSync } from 'fs';
import { join } from 'path';

import en from '../src/i18n/locales/en';

const DIR = join(__dirname, '../src/i18n/locales');
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, ''));
const KEYS = Object.keys(en) as (keyof typeof en)[];
const COUNTS = ['count.release', 'count.link', 'count.youtubeLink'];

const params = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe.each(FILES)('%s', (code) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const texts: Record<string, string> = require(join(DIR, code)).default;

  test('has every text, none empty, with the same parameters', () => {
    for (const key of KEYS) {
      expect([key, texts[key]?.trim()]).toEqual([key, expect.any(String)]);
      expect([key, texts[key].trim().length > 0]).toEqual([key, true]);
      expect([key, params(texts[key])]).toEqual([key, params(en[key])]);
    }
  });

  test('has no unknown keys', () => {
    const plural = /^count\.\w+\.(zero|one|two|few|many|other)$/;
    for (const key of Object.keys(texts)) {
      expect([key, key in en || plural.test(key)]).toEqual([key, true]);
    }
  });

  test('has every plural form the language uses', () => {
    const forms = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
    for (const base of COUNTS) {
      for (const form of forms) {
        expect([`${base}.${form}`, typeof texts[`${base}.${form}`]]).toEqual([`${base}.${form}`, 'string']);
      }
    }
  });

  test('keeps brand names', () => {
    expect(texts['about.discogs']).toContain('This application uses Discogs’ API');
  });
});
