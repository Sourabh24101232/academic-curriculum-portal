/**
 * Normalizes academic batch strings into the canonical "YYYY - YYYY" format.
 * Examples:
 *   "2026-2030"   -> "2026 - 2030"
 *   "2026 – 2030" -> "2026 - 2030"
 *   "2026  -2030" -> "2026 - 2030"
 */
export const normalizeBatch = (value) => {
  if (value === undefined || value === null) return '';
  const trimmed = String(value).trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  const match = trimmed.match(/^(\d{4})\s*[-–—−]\s*(\d{4})$/);
  if (match) {
    return `${match[1]} - ${match[2]}`;
  }

  const shortMatch = trimmed.match(/^(\d{4})\s*[-–—−]\s*(\d{2})$/);
  if (shortMatch) {
    const startYear = shortMatch[1];
    const startCentury = parseInt(startYear.slice(0, 2), 10);
    const startTwoDigit = parseInt(startYear.slice(2), 10);
    const endTwoDigit = parseInt(shortMatch[2], 10);
    const endCentury = endTwoDigit < startTwoDigit ? startCentury + 1 : startCentury;
    return `${startYear} - ${endCentury}${shortMatch[2]}`;
  }

  return trimmed;
};

/**
 * Returns common persisted formatting variants for a canonical batch string
 * so database queries continue to match any legacy un-normalized rows.
 */
export const getBatchQueryVariants = (value) => {
  const normalized = normalizeBatch(value);
  if (!normalized) return [];

  const variants = new Set([normalized]);
  const rawTrimmed = typeof value === 'string' ? value.trim() : '';
  if (rawTrimmed) {
    variants.add(rawTrimmed);
  }

  const match = normalized.match(/^(\d{4}) - (\d{4})$/);
  if (match) {
    const [, start, end] = match;
    const shortEnd = end.slice(2);
    variants.add(`${start}-${end}`);
    variants.add(`${start} -${end}`);
    variants.add(`${start}- ${end}`);
    variants.add(`${start} – ${end}`);
    variants.add(`${start}–${end}`);
    variants.add(`${start} — ${end}`);
    variants.add(`${start}—${end}`);
    variants.add(`${start}-${shortEnd}`);
    variants.add(`${start} - ${shortEnd}`);
    variants.add(`${start}–${shortEnd}`);
  }

  return Array.from(variants);
};

export const getBatchQueryVariantsForList = (values = []) => {
  const variants = new Set();
  for (const value of values) {
    for (const variant of getBatchQueryVariants(value)) {
      variants.add(variant);
    }
  }
  return Array.from(variants);
};

export default {
  normalizeBatch,
  getBatchQueryVariants,
  getBatchQueryVariantsForList
};
