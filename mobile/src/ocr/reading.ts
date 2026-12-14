/**
 * Turns what the text recogniser found into ranked candidates (same ranking as
 * the former server's backend/app/services/ocr_service.py, see git history).
 *
 * 1. Assemble boxes into text lines, so "FL5-" + "5163" becomes one reading.
 *    Lines follow the text's slope and, for titles, only join text of similar
 *    size (small print next to a title stays apart).
 * 2. Clean readings (upper-case ASCII: "Björk" → "BJORK") and fix lookalike
 *    characters inside digit runs (O→0, I→1...).
 * 3. Rank: confidence × agreement between image variants × text size × how much
 *    the text looks like a catalog number (or, for titles, a plausible length).
 *
 * "text" reads an album title or an artist name: a title set on two or three
 * lines of the same size is also offered joined into one reading.
 */
import type { OcrKind, TextBlock } from '../types/ocr';

export const MAX_CANDIDATES = 4;
/** "text": lines at least this fraction of the tallest line can be joined (up to 3). */
export const JOIN_MIN_HEIGHT = 0.75;
export const MAX_JOINED_LINES = 3;
/** "text": boxes on one line must have glyph heights within this ratio. */
export const SAME_LINE_SIZE_RATIO = 0.6;

/** One piece of text the recogniser found: text, confidence 0–1, pixel bounds. */
export interface Box {
  text: string;
  conf: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** The text's slope (dy/dx); 0 when unknown. */
  slope?: number;
  /** Letter height across the slope; a tilted line's upright box is taller. */
  glyphHeight?: number;
}

export interface Reading {
  text: string;
  conf: number;
  /** Relative to the image height, 0–1. */
  height: number;
  /** Cut by the top/bottom of the frame: likely clutter. */
  touchesEdge: boolean;
}

const height = (b: Box) => b.y1 - b.y0;
const lineHeight = (b: Box) => b.glyphHeight || height(b);
const cx = (b: Box) => (b.x0 + b.x1) / 2;
const cy = (b: Box) => (b.y0 + b.y1) / 2;

// ── Cleaning ───────────────────────────────────────────────────────────────
const COMBINING = /[̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯]/g;
/** Letters Unicode does not decompose into a base letter plus an accent. */
const PLAIN_LETTERS: Record<string, string> = { Æ: 'AE', Œ: 'OE', Ø: 'O', Ł: 'L', Đ: 'D', Þ: 'TH' };
const APOSTROPHES = /[’‘`´]/g;

/** Upper-case and drop accents: "Björk" → "BJORK", "Róisín" → "ROISIN". */
export function toAscii(text: string): string {
  return text
    .replace(APOSTROPHES, "'")
    .toUpperCase()
    .normalize('NFKD')
    .replace(COMBINING, '')
    .replace(/[ÆŒØŁĐÞ]/g, (c) => PLAIN_LETTERS[c] ?? c);
}

/** Upper-case ASCII: letters, digits, space - / . (and ' & for titles and names). */
export function cleanText(raw: string, kind: OcrKind = 'catno'): string {
  const allowed = kind === 'catno' ? /[^A-Z0-9 \-/.]/g : /[^A-Z0-9 \-/.'&]/g;
  const text = toAscii(raw || '')
    .replace(allowed, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ \-/.]+|[ \-/.]+$/g, '');
  // "FL5 - 5163" → "FL5-5163"
  return text.replace(/\s*([-/])\s*/g, '$1');
}

const TO_DIGIT: Record<string, string> = {
  O: '0', Q: '0', D: '0', I: '1', L: '1', '|': '1', Z: '2', S: '5', B: '8', G: '6', T: '7',
};
const TO_LETTER: Record<string, string> = { '0': 'O', '1': 'I', '5': 'S', '8': 'B' };
const isDigit = (c: string | undefined) => !!c && c >= '0' && c <= '9';
const isAlpha = (c: string | undefined) => !!c && /^[A-Za-z]$/.test(c);

/**
 * Letters *between* digits become digits ("AUS1O7" → "AUS107"), and 0/1/5/8
 * *between* letters become O/I/S/B ("EV0C 416" → "EVOC 416"). Characters at a
 * run's edge stay: catalog numbers often end in a letter or mix both in a prefix.
 */
export function fixLookalikes(text: string): string {
  const chars = [...text];
  const digitIdx = chars.flatMap((c, i) => (isDigit(c) ? [i] : []));
  for (let k = 0; k + 1 < digitIdx.length; k++) {
    const a = digitIdx[k];
    const b = digitIdx[k + 1];
    const gap = chars.slice(a + 1, b);
    if (gap.length > 0 && gap.length <= 2 && gap.every(isAlpha)) {
      const mapped = gap.map((c) => TO_DIGIT[c] ?? c);
      if (mapped.every(isDigit)) chars.splice(a + 1, gap.length, ...mapped);
    }
  }
  for (let i = 1; i < chars.length - 1; i++) {
    if (chars[i] in TO_LETTER && isAlpha(chars[i - 1]) && isAlpha(chars[i + 1])) {
      chars[i] = TO_LETTER[chars[i]];
    }
  }
  return chars.join('');
}

/** Comparison key: letters and digits only. */
export const normalizeKey = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

const CATNO = /^[A-Z]{1,8}[0-9]?[ \-/.]?[0-9]{1,6}[A-Z]{0,3}$/;

/** How much a string looks like a catalog number (TRU123, SHVL 804, K7-001). */
export function shapeScore(text: string): number {
  const key = normalizeKey(text);
  if (key.length < 2) return 0.15;
  const hasLetter = /[A-Z]/.test(key);
  const hasDigit = /[0-9]/.test(key);
  if (CATNO.test(text)) return 1.4;
  if (hasLetter && hasDigit && key.length >= 3 && key.length <= 16) return 1.15;
  if (key.length > 24) return 0.5;
  if (hasDigit && !hasLetter) return 0.8; // half a catalog number
  return 0.85; // words: an artist or label name is still a useful search
}

/** Titles and names: only very short or very long strings lose. */
export function textShapeScore(text: string): number {
  const key = normalizeKey(text);
  if (key.length < 2) return 0.15;
  if (key.length > 48) return 0.6;
  return 1.0;
}

// ── Lines ──────────────────────────────────────────────────────────────────
/** Whether `box` continues `ref`'s line: its centre sits on ref's (sloped) midline. */
export function sameLine(ref: Box, box: Box, kind: OcrKind = 'catno'): boolean {
  const expectedCy = cy(ref) + (ref.slope ?? 0) * (cx(box) - cx(ref));
  if (Math.abs(cy(box) - expectedCy) >= 0.5 * Math.min(lineHeight(ref), lineHeight(box))) return false;
  if (kind === 'text') {
    const [small, large] = [lineHeight(ref), lineHeight(box)].sort((a, b) => a - b);
    return small >= SAME_LINE_SIZE_RATIO * large;
  }
  return true;
}

/** Group boxes into text lines, top to bottom, each sorted left to right. */
export function assembleLines(boxes: Box[], kind: OcrKind = 'catno'): Box[][] {
  const lines: Box[][] = [];
  for (const box of [...boxes].sort((a, b) => cy(a) - cy(b))) {
    const line = lines.find((l) => l.some((ref) => sameLine(ref, box, kind)));
    if (line) line.push(box);
    else lines.push([box]);
  }
  return lines.map((l) => l.sort((a, b) => a.x0 - b.x0));
}

/** Join a line's boxes, with a space where there is a visible gap. */
export function joinLine(line: Box[]): string {
  let out = line[0].text;
  for (let i = 1; i < line.length; i++) {
    const prev = line[i - 1];
    const box = line[i];
    const gap = box.x0 - prev.x1;
    let right = box.text;
    // Overlapping detections may read the shared character twice ("SZY" + "Y41").
    if (gap < 0 && out && right && out[out.length - 1] === right[0]) right = right.slice(1);
    const sep = gap > 0.25 * Math.max(height(prev), height(box)) ? ' ' : '';
    out = `${out}${sep}${right}`;
  }
  return out;
}

// ── Readings ───────────────────────────────────────────────────────────────
/** A reading of `text`, made of the boxes in `part`; null when nothing is left. */
export function reading(
  text: string,
  part: Box[],
  imageHeight: number,
  kind: OcrKind = 'catno',
  joined?: Box[][],
): Reading | null {
  const cleaned = fixLookalikes(cleanText(text, kind));
  if (!normalizeKey(cleaned)) return null;
  const chars = part.map((b) => normalizeKey(b.text).length || 1);
  const conf = part.reduce((sum, b, i) => sum + b.conf * chars[i], 0) / chars.reduce((a, b) => a + b, 0);
  const edge = 0.02 * imageHeight;
  const touches = (boxes: Box[]) =>
    Math.min(...boxes.map((b) => b.y0)) <= edge || Math.max(...boxes.map((b) => b.y1)) >= imageHeight - edge;
  return {
    text: cleaned,
    conf,
    // Type size: the tallest box's letters, not a joined block's full height.
    height: Math.max(...part.map(lineHeight)) / imageHeight,
    // A joined block is clutter only if every one of its lines is.
    touchesEdge: joined ? joined.every(touches) : touches(part),
  };
}

/** One image's boxes as candidate readings: whole lines, and single boxes of longer lines. */
export function readingsFromBoxes(allBoxes: Box[], imageHeight: number, kind: OcrKind = 'catno'): Reading[] {
  const boxes = allBoxes.filter((b) => cleanText(b.text));
  if (!boxes.length) return [];
  const lines = assembleLines(boxes, kind);
  const readings: (Reading | null)[] = [];
  for (const line of lines) {
    readings.push(reading(joinLine(line), line, imageHeight, kind));
    if (line.length > 1) readings.push(...line.map((b) => reading(b.text, [b], imageHeight, kind)));
  }
  if (kind === 'text') {
    const lineSize = (line: Box[]) => Math.max(...line.map(lineHeight));
    const tallest = Math.max(...lines.map(lineSize));
    const large = lines.filter((line) => lineSize(line) >= JOIN_MIN_HEIGHT * tallest);
    if (large.length >= 2 && large.length <= MAX_JOINED_LINES) {
      readings.push(reading(large.map(joinLine).join(' '), large.flat(), imageHeight, kind, large));
    }
  }
  return readings.filter((r): r is Reading => r !== null);
}

/** (score, text) of every distinct reading across image variants, best first. */
export function scoreReadings(perVariant: Reading[][], kind: OcrKind = 'catno'): [number, string][] {
  const groups = new Map<string, Reading[]>();
  for (const readings of perVariant) {
    const best = new Map<string, Reading>();
    for (const r of readings) {
      const key = normalizeKey(r.text);
      const seen = best.get(key);
      if (!seen || r.conf > seen.conf) best.set(key, r);
    }
    for (const [key, r] of best) groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  if (!groups.size) return [];

  const tallest = Math.max(...[...groups.values()].flat().map((r) => r.height)) || 1;
  const variants = Math.max(1, perVariant.length);
  // A reading inside a longer one ("AT6-7" in "AT6-77") supports the longer one
  // and is itself likely a truncation.
  const keys = [...groups.keys()];
  const support = new Map(keys.map((k) => [k, 0]));
  const truncated = new Set<string>();
  for (const short of keys) {
    for (const long of keys) {
      if (short !== long && short.length >= 2 && long.includes(short)) {
        support.set(long, (support.get(long) ?? 0) + 0.5 * (groups.get(short)?.length ?? 0));
        truncated.add(short);
      }
    }
  }

  const scored: [number, string][] = [];
  for (const [key, rs] of groups) {
    const votes = Math.min(variants, rs.length + (support.get(key) ?? 0));
    const conf = rs.reduce((s, r) => s + r.conf, 0) / rs.length;
    const h = Math.max(...rs.map((r) => r.height));
    // Most frequent spelling wins the display form (separators can differ).
    const spellings = [...new Set(rs.map((r) => r.text))];
    const count = (t: string) => rs.filter((r) => r.text === t).length;
    const display = spellings.reduce((a, b) =>
      count(b) > count(a) || (count(b) === count(a) && b.length > a.length) ? b : a,
    );
    const score =
      conf *
      (0.6 + (0.4 * votes) / variants) *
      Math.sqrt(h / tallest) *
      (kind === 'catno' ? shapeScore(display) : textShapeScore(display)) *
      (rs.every((r) => r.touchesEdge) ? 0.6 : 1.0) *
      (truncated.has(key) ? 0.85 : 1.0);
    scored.push([score, display]);
  }
  return scored.sort((a, b) => b[0] - a[0]);
}

/** The best candidates, confidence relative to the best one. */
export function asBlocks(scored: [number, string][], limit: number = MAX_CANDIDATES): TextBlock[] {
  if (!scored.length) return [];
  const best = scored[0][0] || 1;
  return scored.slice(0, limit).map(([score, text]) => ({
    text,
    confidence: Math.round(Math.min(1, (score / best) * Math.min(1, best)) * 1000) / 1000,
  }));
}
