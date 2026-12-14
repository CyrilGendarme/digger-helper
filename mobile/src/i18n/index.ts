/**
 * App texts. `t('key')` reads the current language; screens re-render when it
 * changes (the navigator is remounted). Languages are listed in languages.ts,
 * one file each in locales/. Missing texts fall back to English.
 */
import { LANGUAGES } from './languages';
import en from './locales/en';
import type { CountBase, TextKey, Texts } from './types';

export { LANGUAGES };
export type { TextKey };

export type Language = keyof typeof LANGUAGES;

let current: Language = 'en';
let pluralRules: Intl.PluralRules | null = null;

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGES, value);
}

/** The app language for a BCP-47 tag (zh-Hant-TW → zh-Hant, nb-NO → nb), or null. */
export function matchLanguage(tag: string): Language | null {
  const parts = tag.replace(/_/g, '-').split('-');
  const code = parts[0].toLowerCase();
  const rest = parts.slice(1).map((p) => p.toLowerCase());
  const candidates: string[] = [];
  if (code === 'zh') {
    const traditional = rest.includes('hant') || rest.some((p) => ['tw', 'hk', 'mo'].includes(p));
    candidates.push(traditional ? 'zh-Hant' : 'zh-Hans');
  }
  const aliases: Record<string, string> = { no: 'nb', nn: 'nb', tl: 'fil', iw: 'he', in: 'id' };
  candidates.push(aliases[code] ?? code);
  return candidates.find(isLanguage) ?? null;
}

/** The phone's first language the app has, else English. */
export function deviceLanguage(): Language {
  try {
    // Loaded here, not at import: only the preferences need it.
    const { getLocales } = require('expo-localization') as typeof import('expo-localization');
    for (const locale of getLocales()) {
      const found = matchLanguage(locale.languageTag ?? locale.languageCode ?? '');
      if (found) return found;
    }
  } catch {
    // No native module (tests, web): English.
  }
  return 'en';
}

export function setLanguage(language: Language): void {
  current = language;
  try {
    pluralRules = new Intl.PluralRules(language);
  } catch {
    pluralRules = null;
  }
}

export function getLanguage(): Language {
  return current;
}

/** Written right to left (Arabic, Hebrew, Persian, Urdu). */
export function isRtl(language: Language = current): boolean {
  return 'rtl' in LANGUAGES[language] && LANGUAGES[language].rtl === true;
}

type Params = Record<string, string | number>;

function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function t(key: TextKey, params?: Params): string {
  const texts: Texts = LANGUAGES[current].texts;
  return fill(texts[key] ?? en[key], params);
}

/**
 * Counted text in the language's plural form (CLDR rules: Arabic has six,
 * Russian four, Japanese one): `<base>.<form>`, falling back to `.other`.
 */
export function tCount(base: CountBase, n: number): string {
  const texts = LANGUAGES[current].texts as Record<string, string | undefined>;
  const form = pluralRules?.select(n) ?? (n === 1 ? 'one' : 'other');
  const text = texts[`${base}.${form}`] ?? texts[`${base}.other`] ?? en[`${base}.other`];
  return fill(text, { n: n.toLocaleString(current) });
}

setLanguage(current);
