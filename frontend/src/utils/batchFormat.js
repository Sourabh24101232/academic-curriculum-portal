/**
 * Normalizes academic batch strings into the canonical "YYYY - YYYY" format.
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

export const normalizeBatchList = (batches = []) => {
  const seen = new Set();
  const result = [];
  for (const batch of batches) {
    const normalized = normalizeBatch(batch);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
};
