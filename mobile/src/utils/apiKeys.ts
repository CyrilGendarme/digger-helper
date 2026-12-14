/**
 * Finds an API key in scanned text (OCR lines or a QR code). Keys are long
 * random strings, so they are recognised by their shape:
 *   - YouTube (Google API key): "AIza" followed by 35 letters, digits, - or _.
 *   - Discogs personal access token: 40 letters and digits.
 * A key can wrap onto the next line on screen: lines are also tried joined.
 */
export type KeyKind = 'discogs' | 'youtube';

const YOUTUBE = /AIza[0-9A-Za-z_-]{35}/;
const DISCOGS_LENGTH = 40;

/** Runs of letters and digits that mix both (not words), with the token's length first. */
function discogsCandidates(text: string): string[] {
  const runs = text.match(/[A-Za-z0-9]{30,}/g) ?? [];
  const mixed = runs.filter((r) => /[0-9]/.test(r) && /[A-Za-z]/.test(r));
  return [
    ...mixed.filter((r) => r.length === DISCOGS_LENGTH),
    // A longer run is the token glued to its neighbour by the OCR: no guess.
  ];
}

export function findKey(kind: KeyKind, lines: string[]): string | null {
  // As read; without spaces (the OCR can split a key); joined to the next line.
  const cleaned = lines.map((l) => l.replace(/\s+/g, ''));
  const tries = [
    ...lines,
    ...cleaned,
    ...lines.slice(1).map((l, i) => `${lines[i].trimEnd()}${l.trimStart()}`),
  ];
  for (const text of tries) {
    if (kind === 'youtube') {
      const match = text.match(YOUTUBE);
      if (match) return match[0];
    } else {
      const [match] = discogsCandidates(text);
      if (match) return match;
    }
  }
  return null;
}
