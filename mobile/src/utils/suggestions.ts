const key = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * Other OCR readings worth offering as one-tap searches: distinct from the
 * current query and from each other (ignoring case and separators).
 */
export function suggestionsFor(readings: string[], query: string, max = 3): string[] {
  const seen = new Set([key(query)]);
  const out: string[] = [];
  for (const text of readings) {
    const k = key(text);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(text.trim());
    if (out.length === max) break;
  }
  return out;
}
