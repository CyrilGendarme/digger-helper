/**
 * The on-device ranking must match the former Python server's, which was tuned on
 * benchmark photos (fixtures generated from backend/app/services/ocr_service.py,
 * removed after commit db977d6).
 */
import parity from './fixtures/ocr-parity.json';
import {
  asBlocks,
  cleanText,
  fixLookalikes,
  readingsFromBoxes,
  scoreReadings,
  shapeScore,
  textShapeScore,
  type Box,
} from '../src/ocr/reading';
import type { OcrKind } from '../src/types/ocr';

type FixtureBox = Omit<Box, 'glyphHeight'> & { glyphHeight: number | null };

describe('cleaning matches the Python version', () => {
  it.each(parity.clean.map((c) => [c.in, c.kind, c] as const))('%j (%s)', (input, kind, expected) => {
    const clean = cleanText(input, kind as OcrKind);
    expect(clean).toBe(expected.clean);
    expect(fixLookalikes(clean)).toBe(expected.fixed);
    expect(shapeScore(clean)).toBe(expected.shape);
    expect(textShapeScore(clean)).toBe(expected.textShape);
  });
});

describe('ranking matches the Python version', () => {
  it.each(parity.boxes.map((c, i) => [i, c] as const))('case %i', (_i, c) => {
    const kind = c.kind as OcrKind;
    const perVariant = (c.variants as FixtureBox[][]).map((boxes) =>
      readingsFromBoxes(
        boxes.map((b) => ({ ...b, glyphHeight: b.glyphHeight ?? undefined })),
        c.height,
        kind,
      ),
    );
    const blocks = asBlocks(scoreReadings(perVariant, kind));
    expect(blocks.map((b) => b.text)).toEqual(c.blocks.map((b) => b.text));
    // Python rounds halves to even, JavaScript up: the third decimal may differ.
    blocks.forEach((b, i) => expect(Math.abs(b.confidence - c.blocks[i].confidence)).toBeLessThanOrEqual(0.0015));
  });
});

describe('readings', () => {
  const box = (text: string, x0: number, y0: number, w: number, h: number): Box => ({
    text, conf: 1, x0, y0, x1: x0 + w, y1: y0 + h,
  });

  it('joins pieces of one line into a catalog number', () => {
    const blocks = asBlocks(scoreReadings([readingsFromBoxes([box('FL5-', 10, 40, 60, 30), box('5163', 72, 41, 70, 30)], 120)]));
    expect(blocks[0].text).toBe('FL5-5163');
  });

  it('offers a title set on two lines joined', () => {
    const lines = [box('HOMO', 10, 20, 200, 30), box('GENIC', 10, 60, 220, 30), box('remastered 2019', 10, 100, 90, 8)];
    const texts = asBlocks(scoreReadings([readingsFromBoxes(lines, 120, 'text')], 'text')).map((b) => b.text);
    expect(texts).toContain('HOMO GENIC');
    expect(texts).not.toContain('HOMO GENIC REMASTERED 2019');
  });
});
