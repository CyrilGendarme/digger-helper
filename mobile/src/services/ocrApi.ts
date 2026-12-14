/**
 * Read the text in a cropped photo, on the phone (Google ML Kit, Latin model
 * bundled with the app: works offline).
 *
 * 1. A crop taller than wide most likely arrived sideways: each orientation is
 *    read and the best one is kept.
 * 2. A second, smaller version of the image is read too: the two readings vote.
 * 3. src/ocr/reading.ts ranks the candidates.
 *
 * ML Kit is native code: Expo Go does not include it. There, reading throws
 * OcrUnavailable and the user types the reference instead.
 */
import { requireOptionalNativeModule } from 'expo';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { asBlocks, readingsFromBoxes, reading, scoreReadings, type Box, type Reading } from '../ocr/reading';
import type { OCRResponse, OcrKind } from '../types/ocr';
import { t } from '../i18n';

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
interface MlLine {
  text: string;
  frame: Rect;
  elements: { text: string; frame: Rect }[];
}
export interface MlText {
  text: string;
  blocks: { text: string; frame: Rect; lines: MlLine[] }[];
}
interface TextRecognitionModule {
  recognizeText(imagePath: string): Promise<MlText>;
}

const mlkit = requireOptionalNativeModule<TextRecognitionModule>('RNMLKitTextRecognition');

/** An image this much taller than wide is read in the other orientations too. */
export const SIDEWAYS_RATIO = 1.1;
/** The second voter: the image at this scale. */
const SMALL_SCALE = 2 / 3;

export class OcrUnavailable extends Error {
  constructor() {
    super(t('error.ocrUnavailable'));
    this.name = 'OcrUnavailable';
  }
}

export const onDeviceOcrAvailable = () => mlkit !== null;

const toBox = (text: string, f: Rect, extra: Partial<Box> = {}): Box => ({
  text,
  conf: 1, // ML Kit gives no confidence: size, shape and votes rank instead
  x0: f.left,
  y0: f.top,
  x1: f.right,
  y1: f.bottom,
  ...extra,
});

/**
 * ML Kit lines as boxes. A line's slope comes from its first and last words, and
 * its letter height from its words (a tilted line's upright frame is taller).
 */
export function linesAsBoxes(text: MlText): { lines: Box[]; words: Box[][] } {
  const lines: Box[] = [];
  const words: Box[][] = [];
  for (const block of text.blocks) {
    for (const line of block.lines) {
      const els = line.elements.map((e) => toBox(e.text, e.frame));
      let slope = 0;
      let glyphHeight: number | undefined;
      if (els.length >= 2) {
        const first = els[0];
        const last = els[els.length - 1];
        const dx = (last.x0 + last.x1) / 2 - (first.x0 + first.x1) / 2;
        if (Math.abs(dx) > 1e-6) slope = ((last.y0 + last.y1) / 2 - (first.y0 + first.y1) / 2) / dx;
        const heights = els.map((e) => e.y1 - e.y0).sort((a, b) => a - b);
        glyphHeight = heights[Math.floor(heights.length / 2)];
      }
      lines.push(toBox(line.text, line.frame, { slope, glyphHeight }));
      words.push(els);
    }
  }
  return { lines, words };
}

/** Candidate readings of one recognised image. */
export function readingsFromText(text: MlText, imageHeight: number, kind: OcrKind): Reading[] {
  const { lines, words } = linesAsBoxes(text);
  const readings = readingsFromBoxes(lines, imageHeight, kind);
  if (kind === 'catno') {
    // "CAT NO. TRU 123" is one ML Kit line: offer its words too.
    for (const els of words) {
      if (els.length > 1) {
        for (const el of els) {
          const r = reading(el.text, [el], imageHeight, kind);
          if (r) readings.push(r);
        }
      }
    }
  }
  return readings;
}

interface Prepared {
  uri: string;
  width: number;
  height: number;
}

/** The image rotated and/or scaled, saved as JPEG (no change: just its size). */
async function prepare(uri: string, rotate = 0, scale = 1): Promise<Prepared> {
  const context = ImageManipulator.manipulate(uri);
  if (rotate) context.rotate(rotate);
  const probe = await context.renderAsync();
  try {
    if (!rotate && scale === 1) return { uri, width: probe.width, height: probe.height };
    if (scale !== 1) {
      context.resize({ width: Math.max(1, Math.round(probe.width * scale)) });
      const scaled = await context.renderAsync();
      try {
        const saved = await scaled.saveAsync({ compress: 0.95, format: SaveFormat.JPEG });
        return { uri: saved.uri, width: saved.width, height: saved.height };
      } finally {
        scaled.release();
      }
    }
    const saved = await probe.saveAsync({ compress: 0.95, format: SaveFormat.JPEG });
    return { uri: saved.uri, width: saved.width, height: saved.height };
  } finally {
    probe.release();
    context.release();
  }
}

async function read(image: Prepared, kind: OcrKind): Promise<{ readings: Reading[]; raw: string }> {
  if (!mlkit) throw new OcrUnavailable();
  const text = await mlkit.recognizeText(image.uri);
  return { readings: readingsFromText(text, image.height, kind), raw: text.text };
}

/** All the text in an image, line by line, as read (for API keys, not records). */
export async function readLines(imageUri: string): Promise<string[]> {
  if (!mlkit) throw new OcrUnavailable();
  const text = await mlkit.recognizeText(imageUri);
  return text.blocks.flatMap((block) => block.lines.map((line) => line.text));
}

const topScore = (readings: Reading[], kind: OcrKind) => scoreReadings([readings], kind)[0]?.[0] ?? 0;

/**
 * Read the catalog number (or, for 'text', the title or name) in an image.
 * @param imageUri - local file URI of the cropped photo
 */
export async function extractTextFromImage(imageUri: string, kind: OcrKind = 'catno'): Promise<OCRResponse> {
  if (!mlkit) throw new OcrUnavailable();
  let image = await prepare(imageUri);
  let first = await read(image, kind);
  let angle = 0;

  if (image.height > image.width * SIDEWAYS_RATIO) {
    for (const candidate of [90, 270]) {
      const rotated = await prepare(imageUri, candidate);
      const result = await read(rotated, kind);
      if (topScore(result.readings, kind) > topScore(first.readings, kind)) {
        image = rotated;
        first = result;
        angle = candidate;
      }
    }
  }

  const perVariant = [first.readings];
  try {
    perVariant.push((await read(await prepare(imageUri, angle, SMALL_SCALE), kind)).readings);
  } catch {
    // The first reading is enough on its own.
  }
  return { blocks: asBlocks(scoreReadings(perVariant, kind)), raw_text: first.raw };
}
