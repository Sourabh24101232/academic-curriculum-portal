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
    variants.add(`${start}-${end}`);
    variants.add(`${start} -${end}`);
    variants.add(`${start}- ${end}`);
    variants.add(`${start} – ${end}`);
    variants.add(`${start}–${end}`);
    variants.add(`${start} — ${end}`);
    variants.add(`${start}—${end}`);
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
