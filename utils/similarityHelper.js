function normalizeText(s = '') {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[\W_]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function jaccard(aTokens, bTokens) {
  const a = new Set(aTokens);
  const b = new Set(bTokens);
  const intersection = [...a].filter(x => b.has(x)).length;
  const union = new Set([...a, ...b]).size || 1;
  return intersection / union;
}

function calculateSimilarity(a = '', b = '') {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const aTokens = normalizeText(a);
  const bTokens = normalizeText(b);
  return jaccard(aTokens, bTokens);
}

function isDuplicate(jobA = {}, jobB = {}) {
  const titleSim = calculateSimilarity(jobA.title || '', jobB.title || '');
  const companySim = calculateSimilarity(jobA.company || '', jobB.company || '');
  const locationSim = calculateSimilarity(jobA.location || '', jobB.location || '');

  const linkA = String(jobA.apply_link || '').toLowerCase().trim();
  const linkB = String(jobB.apply_link || '').toLowerCase().trim();
  const linkSim = linkA && linkB ? (linkA === linkB ? 1 : calculateSimilarity(linkA, linkB)) : 0;

  // Duplicate if links match strongly OR title+company both similar enough
  if (linkSim >= 0.95) return true;
  if (titleSim >= 0.7 && companySim >= 0.75) return true;
  if (titleSim >= 0.85 && locationSim >= 0.6) return true;
  return false;
}

module.exports = {
  calculateSimilarity,
  isDuplicate
};
