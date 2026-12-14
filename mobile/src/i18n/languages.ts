/**
 * The app's languages. To add one: a file in locales/ with every key of
 * locales/en.ts (the locales test checks it), then a line here.
 * Plain data only: app.config.ts reads it too (store language list, iOS
 * camera prompt).
 */
import type { Texts } from './types';
import ar from './locales/ar';
import bg from './locales/bg';
import bn from './locales/bn';
import ca from './locales/ca';
import cs from './locales/cs';
import da from './locales/da';
import de from './locales/de';
import el from './locales/el';
import en from './locales/en';
import es from './locales/es';
import fa from './locales/fa';
import fi from './locales/fi';
import fil from './locales/fil';
import fr from './locales/fr';
import he from './locales/he';
import hi from './locales/hi';
import hr from './locales/hr';
import hu from './locales/hu';
import id from './locales/id';
import it from './locales/it';
import ja from './locales/ja';
import ko from './locales/ko';
import ms from './locales/ms';
import nb from './locales/nb';
import nl from './locales/nl';
import pl from './locales/pl';
import pt from './locales/pt';
import ro from './locales/ro';
import ru from './locales/ru';
import sk from './locales/sk';
import sr from './locales/sr';
import sv from './locales/sv';
import sw from './locales/sw';
import ta from './locales/ta';
import th from './locales/th';
import tr from './locales/tr';
import uk from './locales/uk';
import ur from './locales/ur';
import vi from './locales/vi';
import zhHans from './locales/zh-Hans';
import zhHant from './locales/zh-Hant';

export interface LanguageInfo {
  /** The language's own name. */
  name: string;
  texts: Texts;
  /** Written right to left: the layout is mirrored. */
  rtl?: boolean;
}

export const LANGUAGES = {
  ar: { name: 'العربية', texts: ar, rtl: true },
  bg: { name: 'Български', texts: bg },
  bn: { name: 'বাংলা', texts: bn },
  ca: { name: 'Català', texts: ca },
  cs: { name: 'Čeština', texts: cs },
  da: { name: 'Dansk', texts: da },
  de: { name: 'Deutsch', texts: de },
  el: { name: 'Ελληνικά', texts: el },
  en: { name: 'English', texts: en },
  es: { name: 'Español', texts: es },
  fa: { name: 'فارسی', texts: fa, rtl: true },
  fi: { name: 'Suomi', texts: fi },
  fil: { name: 'Filipino', texts: fil },
  fr: { name: 'Français', texts: fr },
  he: { name: 'עברית', texts: he, rtl: true },
  hi: { name: 'हिन्दी', texts: hi },
  hr: { name: 'Hrvatski', texts: hr },
  hu: { name: 'Magyar', texts: hu },
  id: { name: 'Bahasa Indonesia', texts: id },
  it: { name: 'Italiano', texts: it },
  ja: { name: '日本語', texts: ja },
  ko: { name: '한국어', texts: ko },
  ms: { name: 'Bahasa Melayu', texts: ms },
  nb: { name: 'Norsk bokmål', texts: nb },
  nl: { name: 'Nederlands', texts: nl },
  pl: { name: 'Polski', texts: pl },
  pt: { name: 'Português', texts: pt },
  ro: { name: 'Română', texts: ro },
  ru: { name: 'Русский', texts: ru },
  sk: { name: 'Slovenčina', texts: sk },
  sr: { name: 'Српски', texts: sr },
  sv: { name: 'Svenska', texts: sv },
  sw: { name: 'Kiswahili', texts: sw },
  ta: { name: 'தமிழ்', texts: ta },
  th: { name: 'ไทย', texts: th },
  tr: { name: 'Türkçe', texts: tr },
  uk: { name: 'Українська', texts: uk },
  ur: { name: 'اردو', texts: ur, rtl: true },
  vi: { name: 'Tiếng Việt', texts: vi },
  'zh-Hans': { name: '简体中文', texts: zhHans },
  'zh-Hant': { name: '繁體中文', texts: zhHant },
} satisfies Record<string, LanguageInfo>;
