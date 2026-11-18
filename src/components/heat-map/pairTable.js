/**
 * Rows of the heatmap's Table view, built without the browser running out of
 * memory on large maps: every pair once, strongest |value| first, at most
 * `maxRows` rows (the caller shows a note when `truncated`).
 */

export const MAX_TABLE_ROWS = 50000;
export const MIN_TABLE_ABS = 0.05;

// Keeps the `limit` strongest entries by |value| without sorting everything
// on every insertion: collect, and cut back to `limit` whenever twice as many
// have piled up.
const strongest = (limit) => {
  let items = [];
  let total = 0;
  const cut = () => {
    items.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    items = items.slice(0, limit);
  };
  return {
    add(item) {
      total += 1;
      items.push(item);
      if (items.length >= limit * 2) cut();
    },
    result() {
      cut();
      return { items, total };
    },
  };
};

/**
 * Single dataset: pairs of a row label and a column label with |value| above
 * `minAbs`, never a label with itself. With `symmetric` (a correlation
 * matrix: the same genes on both axes) each unordered pair is listed once.
 */
export const singlePairRows = (graphData, { symmetric = false, minAbs = MIN_TABLE_ABS, maxRows = MAX_TABLE_ROWS } = {}) => {
  const nodes = graphData?.data?.nodes;
  const names = graphData?.data?.feature_names || [];
  if (!nodes) return { rows: [], total: 0, truncated: false };
  const keep = strongest(maxRows);
  const seen = symmetric ? new Set() : null;
  Object.values(nodes).forEach((node) => {
    if (node?.count !== 1 || !Array.isArray(node.features)) return;
    const gene1 = node.objects?.[0];
    node.features.forEach((value, j) => {
      const gene2 = names[j];
      if (gene2 === gene1 || value === null || !Number.isFinite(value) || Math.abs(value) <= minAbs) return;
      if (seen) {
        const key = gene1 < gene2 ? `${gene1}\u0000${gene2}` : `${gene2}\u0000${gene1}`;
        if (seen.has(key)) return;
        seen.add(key);
      }
      keep.add({ value, row: { "Gene 1": gene1, "Gene 2": gene2, "Corr R": value } });
    });
  });
  const { items, total } = keep.result();
  return { rows: items.map((item) => item.row), total, truncated: total > items.length };
};

/**
 * Several datasets: one row per unordered gene pair with the value of every
 * dataset (dataset_scores keys "A_B"; either order is read, and a stored 0 is
 * a value, not a missing one), their Average and the value of largest |r|.
 */
export const multiPairRows = (datasetScores, datasets, { maxRows = MAX_TABLE_ROWS } = {}) => {
  if (!datasetScores || !Array.isArray(datasets)) return { rows: [], total: 0, truncated: false };
  const pairs = new Map();
  datasets.forEach((dataset) => {
    Object.keys(datasetScores[dataset] || {}).forEach((key) => {
      const [a, b] = key.split("_");
      if (!a || !b || a === b) return;
      const [gene1, gene2] = a < b ? [a, b] : [b, a];
      pairs.set(`${gene1}_${gene2}`, [gene1, gene2]);
    });
  });
  const keep = strongest(maxRows);
  pairs.forEach(([gene1, gene2]) => {
    const row = { "Gene 1": gene1, "Gene 2": gene2 };
    const scores = [];
    datasets.forEach((dataset) => {
      const table = datasetScores[dataset] || {};
      const score = table[`${gene1}_${gene2}`] ?? table[`${gene2}_${gene1}`] ?? null;
      row[dataset] = score;
      if (score !== null && Number.isFinite(score)) scores.push(score);
    });
    if (!scores.length) return;
    row.Average = scores.reduce((sum, v) => sum + v, 0) / scores.length;
    row.Max = scores.reduce((best, v) => (Math.abs(v) > Math.abs(best) ? v : best), scores[0]);
    keep.add({ value: row.Max, row });
  });
  const { items, total } = keep.result();
  return { rows: items.map((item) => item.row), total, truncated: total > items.length };
};
