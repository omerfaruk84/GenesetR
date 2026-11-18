/**
 * "Trim low correlations": the rows of a correlation heatmap that correlate
 * with at least one OTHER row at |r| >= threshold. Only the diagonal (a row
 * with itself) is skipped; a correlation of exactly 1 with another row (two
 * guides of one gene, or r >= 0.995 rounded) counts.
 *
 * `heatmap` is the InCHlib structure ({ data: { nodes, feature_names } }).
 * Labels are returned as shown (guide labels such as ATF4_2 included); the API
 * matches a guide label exactly and a bare gene name to all its guides.
 */
export const significantLabels = (heatmap, trimThreshold) => {
  const nodes = heatmap?.data?.nodes;
  if (!nodes) return null;
  const names = heatmap.data.feature_names || [];
  const threshold = Number(trimThreshold) || 0.1;
  const significant = new Set();
  Object.values(nodes).forEach((node) => {
    if (node?.count !== 1 || !Array.isArray(node.features)) return;
    const label = node.objects?.[0];
    const strong = node.features.some(
      (value, j) =>
        names[j] !== label && value !== null && Number.isFinite(value) && Math.abs(value) >= threshold
    );
    if (strong) significant.add(label);
  });
  return Array.from(significant);
};

/** Multi-dataset results: { dataset: reason } of the datasets left out, as a list. */
export const failedDatasets = (result) =>
  Object.entries(result?.errors || {}).map(([dataset, reason]) => ({ dataset, reason: String(reason) }));

/** Notes of a result (fallbacks, missing values, combined guides), wherever the API put them. */
export const resultNotes = (result) => {
  const notes = [...(result?.notes || []), ...(result?.combined_data?.notes || [])];
  return Array.from(new Set(notes.map(String)));
};
