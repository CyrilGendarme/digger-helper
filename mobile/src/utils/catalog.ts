/**
 * Whether free text looks like a catalog number (TRU123, SHVL 804, K7-001,
 * BBE120CLP) rather than an artist or title: letters and digits mixed, short.
 */
export function looksLikeCatalogRef(text: string): boolean {
  const t = text.trim();
  if (t.length < 3 || t.length > 20) return false;
  if (!/[A-Za-z]/.test(t) || !/[0-9]/.test(t)) return false;
  // At most one separator, and only space / - / . / / between the parts.
  return /^[A-Za-z0-9]+(?:[\s\-./][A-Za-z0-9]+)?$/.test(t);
}
