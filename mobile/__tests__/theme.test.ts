import { colors, PLATFORM_META, tint } from '../src/theme';

describe('tint', () => {
  it('appends the alpha channel as two hex digits', () => {
    expect(tint('#C4142F', 1)).toBe('#C4142Fff');
    expect(tint('#C4142F', 0)).toBe('#C4142F00');
    expect(tint('#C4142F', 0.5)).toBe('#C4142F80');
  });

  it('clamps out-of-range alphas', () => {
    expect(tint('#111111', 2)).toBe('#111111ff');
    expect(tint('#111111', -1)).toBe('#11111100');
  });
});

describe('kit palette', () => {
  it('uses the tk-ui-kit brand colours', () => {
    expect(colors.bg).toBe('#111111');
    expect(colors.accent).toBe('#C4142F');
    expect(colors.textBright).toBe('#FFFFFF');
  });

  it('gives every platform a distinct colour', () => {
    const used = Object.values(PLATFORM_META).map((m) => m.color);
    expect(new Set(used).size).toBe(used.length);
  });
});
