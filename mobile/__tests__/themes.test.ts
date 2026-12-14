import { applyTheme, colors, currentTheme, paletteFor, themed, type } from '../src/theme';

afterEach(() => applyTheme('dark', 'normal'));

/** WCAG contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const THEMES = [['dark', 'normal'], ['dark', 'high'], ['light', 'normal'], ['light', 'high']] as const;

test.each(THEMES)('%s / %s: text is readable on every background', (mode, level) => {
  const p = paletteFor(mode, level);
  for (const bg of [p.bg, p.panel, p.surface, p.surfaceRaised]) {
    expect(contrast(p.text, bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(p.textMuted, bg)).toBeGreaterThanOrEqual(level === 'high' ? 7 : 4.5);
  }
  // The kit uses red text on the page, panels and cards, not on raised controls.
  for (const bg of [p.bg, p.panel, p.surface]) {
    expect(contrast(p.accentText, bg)).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
});

test('high contrast raises the contrast of secondary text', () => {
  for (const mode of ['dark', 'light'] as const) {
    const normal = paletteFor(mode, 'normal');
    const high = paletteFor(mode, 'high');
    expect(contrast(high.textMuted, high.bg)).toBeGreaterThan(contrast(normal.textMuted, normal.bg));
  }
});

test('applyTheme switches colours, text styles and themed styles', () => {
  const styles = themed(() => ({ bg: colors.bg, title: type.title.color }));
  expect(styles().bg).toBe('#111111');

  applyTheme('light', 'normal');
  expect(currentTheme()).toEqual({ mode: 'light', contrast: 'normal' });
  expect(colors.bg).toBe(paletteFor('light', 'normal').bg);
  expect(type.title.color).toBe('#000000');
  expect(styles()).toEqual({ bg: colors.bg, title: '#000000' });
});

test('themed styles are built once per theme', () => {
  const make = jest.fn(() => ({}));
  const styles = themed(make);
  styles();
  styles();
  expect(make).toHaveBeenCalledTimes(1);
  applyTheme('dark', 'high');
  styles();
  expect(make).toHaveBeenCalledTimes(2);
});
