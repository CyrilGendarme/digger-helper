import { Platform } from 'react-native';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { FieldType } from './types/record';
import type { Platform as MediaPlatform } from './types/search';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Design tokens — every screen and component pulls colors and sizes from here.
 *
 * Ported from tk-ui-kit (qt_ui_kit/theme.py, github.com/CyrilGendarme/tk-ui-kit-popuri):
 * brand #111111 background, #FFFFFF text, #C4142F red accent, square corners,
 * 1px borders, Staatliches for titles and DM Sans for text. Keep in step with it.
 */
export const colors = {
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

  overlay: 'rgba(0,0,0,0.62)',
  scrim: 'rgba(0,0,0,0.6)',
} as const;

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
export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, letterSpacing: 3, color: colors.textBright },
  title: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 1.6, color: colors.textBright },
  heading: { fontFamily: fonts.textBold, fontSize: 16, color: colors.textBright },
  /** Kit HeaderLabel / Accent.TLabel: Staatliches in the accent text colour. */
  subhead: { fontFamily: fonts.display, fontSize: 17, letterSpacing: 1.4, color: colors.accentText },
  body: { fontFamily: fonts.text, fontSize: 15, color: colors.text },
  bodyBold: { fontFamily: fonts.textBold, fontSize: 15, color: colors.text },
  caption: { fontFamily: fonts.text, fontSize: 13, color: colors.textMuted },
  /** Table headings / overlines: Staatliches, dim. */
  overline: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 1.4, color: colors.textMuted },
  /** Kit Mono.TLabel: catalog numbers, durations, prices, URLs. */
  mono: { fontFamily: fonts.mono, fontSize: 13, color: colors.textMuted },
} as const;

/** Label field types: display name, icon and color used across the Label flow. */
export const FIELD_META: Record<FieldType, { label: string; icon: IconName; color: string }> = {
  artist_name: { label: 'Artist', icon: 'person', color: colors.accentText },
  album_name: { label: 'Album', icon: 'disc', color: colors.warning },
  record_ref: { label: 'Catalog ref', icon: 'barcode', color: colors.success },
  unknown: { label: 'Skip', icon: 'remove-circle-outline', color: colors.textFaint },
};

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
