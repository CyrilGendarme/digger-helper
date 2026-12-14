import type en from './locales/en';

export type TextKey = keyof typeof en;

/** Counted texts: `<base>.one` / `<base>.other`, plus the CLDR forms a language needs. */
export type CountBase = 'count.release' | 'count.link' | 'count.youtubeLink';
export type ExtraPluralForm = 'zero' | 'two' | 'few' | 'many';

export type Texts = Record<TextKey, string> & Partial<Record<`${CountBase}.${ExtraPluralForm}`, string>>;
