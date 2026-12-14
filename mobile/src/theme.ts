import { Platform } from 'react-native';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { Platform as MediaPlatform } from './types/search';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Design tokens — every screen and component pulls colors and sizes from here.
 *
 * Ported from tk-ui-kit (qt_ui_kit/theme.py, github.com/CyrilGendarme/tk-ui-kit-popuri):
 * brand #111111 background, #FFFFFF text, #C4142F red accent, square corners,
 * 1px borders, Staatliches for titles and DM Sans for text. Keep in step with it.
 *
 * Four palettes: night (the kit's) or day, each in normal or high contrast.
 * `colors` and `type` always hold the current one (applyTheme); styles read
 * them through `themed`, so they are rebuilt when the theme changes.
 */
export type ThemeMode = 'dark' | 'light';
export type Contrast = 'normal' | 'high';

const DARK = {
  bg: '#111111', //             BG: brand background
  panel: '#161616', //          BG_PANEL: headers, status strip, table headings
  surface: '#1A1A1A', //        BG_CARD: cards, lists
  surfaceRaised: '#202020', //  BG_INPUT: inputs, buttons
  surfacePressed: '#262626', // BG_HOVER: pressed controls (touch has no hover)
  border: '#2E2E2E', //         BORDER
  borderStrong: '#4A4A4A', //   scroll-handle hover: grabbers, strong dividers
  separator: '#242424', //      SEPARATOR

  textBright: '#FFFFFF', //     FG_BRIGHT: titles, selected items
  text: '#EDEDED', //           FG: body text
  textMuted: '#9A9A9A', //      FG_DIM: secondary text, placeholders
  textFaint: '#5C5C5C', //      FG_DISABLED: disabled, decorative icons only

  accent: '#C4142F', //         ACCENT: primary buttons, selection, focus
  accentHover: '#DA1F3B', //    ACCENT_HOVER
  accentPressed: '#8E0F22', //  ACCENT_DIM: pressed state, subtle accent fills
  accentText: '#EA4A61', //     ACCENT_TEXT: small red text on bg (4.5:1+)
  accentSoft: 'rgba(196,20,47,0.16)',

  success: '#4CC38A',
  successBorder: '#24533D',
  successSoft: '#16281F',
  warning: '#E8A33D',
  danger: '#FF5A6E',
  dangerSoft: '#2A1216',

  // The same in every theme: over the camera, video, or a red fill.
  onAccent: '#FFFFFF',
  onMedia: '#FFFFFF',
  onMediaMuted: '#EDEDED',
  overlay: 'rgba(0,0,0,0.62)',
  scrim: 'rgba(0,0,0,0.6)',
};

export type Palette = Record<keyof typeof DARK, string>;

const DARK_HIGH: Partial<Palette> = {
  bg: '#000000',
  panel: '#0A0A0A',
  surface: '#111111',
  surfaceRaised: '#1A1A1A',
  border: '#6E6E6E',
  borderStrong: '#A0A0A0',
  separator: '#4A4A4A',
  text: '#FFFFFF',
  textMuted: '#D0D0D0',
  textFaint: '#8C8C8C',
  accentText: '#FF8A9A',
  danger: '#FF8A98',
  warning: '#FFC266',
  success: '#6FE0A8',
};

const LIGHT: Palette = {
  ...DARK,
  bg: '#F4F4F2',
  panel: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceRaised: '#ECECEA',
  surfacePressed: '#E0E0DE',
  border: '#D2D2D0',
  borderStrong: '#A6A6A4',
  separator: '#E4E4E2',
  textBright: '#000000',
  text: '#1A1A1A',
  textMuted: '#5E5E5E',
  textFaint: '#A3A3A3',
  accentHover: '#A81028',
  accentText: '#B0122A',
  accentSoft: 'rgba(196,20,47,0.10)',
  success: '#1B7F4E',
  successBorder: '#9FD4B9',
  successSoft: '#E3F3EA',
  warning: '#9A5B00',
  danger: '#C21530',
  dangerSoft: '#FBE4E7',
};

const LIGHT_HIGH: Partial<Palette> = {
  bg: '#FFFFFF',
  surfaceRaised: '#E6E6E6',
  border: '#5A5A5A',
  borderStrong: '#222222',
  separator: '#9A9A9A',
  text: '#000000',
  textMuted: '#2E2E2E',
  textFaint: '#5E5E5E',
  accent: '#A50F27',
  accentText: '#8A0C20',
  danger: '#9E0F25',
  warning: '#6E4100',
  success: '#0F5C37',
};

export function paletteFor(mode: ThemeMode, contrast: Contrast): Palette {
  if (mode === 'light') return { ...LIGHT, ...(contrast === 'high' ? LIGHT_HIGH : {}) };
  return { ...DARK, ...(contrast === 'high' ? DARK_HIGH : {}) };
}

/** The current palette: read it at render time, never copy it into a module constant. */
export const colors: Palette = { ...DARK };

/** Kit spacing (SPACE_XS…XL) plus one larger step for mobile screen padding. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 18, xl: 24, xxl: 32 } as const;

/** The kit draws everything square; `round` is kept for the camera shutter only. */
export const radius = { none: 0, round: 999 } as const;

export const fonts = {
  display: 'Staatliches', // titles, section heads, tabs, table headings (all caps)
  text: 'DMSans',
  textBold: 'DMSans-Bold',
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
} as const;

/** Font files loaded at startup (App.tsx); keys are the family names above. */
export const FONT_ASSETS = {
  [fonts.display]: require('../assets/fonts/Staatliches-Regular.ttf'),
  [fonts.text]: require('../assets/fonts/DMSans-Regular.ttf'),
  [fonts.textBold]: require('../assets/fonts/DMSans-Bold.ttf'),
};

/**
 * Text styles. Custom fonts set the weight through the family (DMSans-Bold),
 * never through fontWeight, which Android ignores or fakes for custom fonts.
 * Staatliches gets wide tracking, like the kit's 110% letter spacing.
 */
function textStyles(c: Palette) {
  return {
    display: { fontFamily: fonts.display, fontSize: 40, letterSpacing: 3, color: c.textBright },
    title: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 1.6, color: c.textBright },
    heading: { fontFamily: fonts.textBold, fontSize: 16, color: c.textBright },
    /** Kit HeaderLabel / Accent.TLabel: Staatliches in the accent text colour. */
    subhead: { fontFamily: fonts.display, fontSize: 17, letterSpacing: 1.4, color: c.accentText },
    body: { fontFamily: fonts.text, fontSize: 15, color: c.text },
    bodyBold: { fontFamily: fonts.textBold, fontSize: 15, color: c.text },
    caption: { fontFamily: fonts.text, fontSize: 13, color: c.textMuted },
    /** Table headings / overlines: Staatliches, dim. */
    overline: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 1.4, color: c.textMuted },
    /** Kit Mono.TLabel: catalog numbers, durations, prices, URLs. */
    mono: { fontFamily: fonts.mono, fontSize: 13, color: c.textMuted },
  };
}

export const type = textStyles(colors);

let current: { mode: ThemeMode; contrast: Contrast } = { mode: 'dark', contrast: 'normal' };
let version = 0;

/** Switches `colors` and `type` to another palette. Screens must re-render to show it. */
export function applyTheme(mode: ThemeMode, contrast: Contrast): void {
  if (mode === current.mode && contrast === current.contrast) return;
  current = { mode, contrast };
  Object.assign(colors, paletteFor(mode, contrast));
  Object.assign(type, textStyles(colors));
  version += 1;
}

export function currentTheme(): { mode: ThemeMode; contrast: Contrast } {
  return current;
}

/**
 * Styles that follow the theme: `export default themed(() => StyleSheet.create({...}))`,
 * then `const styles = useStyles()` in the component (it is cheap: rebuilt once per theme).
 */
export function themed<T>(make: () => T): () => T {
  let cache: T | undefined;
  let builtFor = -1;
  return () => {
    if (builtFor !== version || cache === undefined) {
      cache = make();
      builtFor = version;
    }
    return cache;
  };
}

/** Platform brand colours stay as the platforms' own, so links are recognisable. */
export const PLATFORM_META: Record<MediaPlatform, { label: string; icon: IconName; color: string }> = {
  youtube: { label: 'YouTube', icon: 'logo-youtube', color: '#FF3B30' },
  soundcloud: { label: 'SoundCloud', icon: 'cloud', color: '#FF7A1A' },
  bandcamp: { label: 'Bandcamp', icon: 'musical-notes', color: '#3FB6D8' },
};

/** `color` at a given opacity (0–1), for tinted fills of a hex colour. */
export function tint(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}
