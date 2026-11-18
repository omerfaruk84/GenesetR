/**
 * Pure helpers of the dimensionality-reduction page, the embedding scatter plot
 * and the precomputed-map settings (kept free of React so they can be tested).
 */
import { baseSymbol } from "../../utils/geneLinks";

/**
 * Upper-cased terms of a typed list ("HIC2, ATF4;MYC").
 */
export const parseLabelTerms = (text) =>
  new Set(
    String(text || "")
      .split(/[\s,;]+/)
      .map((term) => term.trim().toUpperCase())
      .filter(Boolean)
  );

/**
 * Whether a point label matches one of `terms`: by the whole label, or by its
 * base symbol, so "HIC2" matches the guide labels HIC2_2, HIC2_3 too, while
 * "HIC2_2" matches only that guide.
 */
export const matchesLabel = (name, terms) => {
  if (name === null || name === undefined || !terms || terms.size === 0) return false;
  const upper = String(name).toUpperCase();
  return terms.has(upper) || terms.has(baseSymbol(upper));
};

/** Indices of every label in `labels` that matches the searched text. */
export const findLabelIndices = (labels, query) => {
  const terms = parseLabelTerms(query);
  if (!Array.isArray(labels) || terms.size === 0) return [];
  const found = [];
  labels.forEach((label, index) => {
    if (matchesLabel(label, terms)) found.push(index);
  });
  return found;
};

/**
 * Axis window around the points at `indices`: their range plus 20 % of the
 * whole data range on each side. Null when it cannot be computed.
 */
export const windowAround = (values, indices, margin = 0.2) => {
  if (!Array.isArray(values) || !indices?.length) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const range = max - min;
  if (!(range > 0)) return null;
  const picked = indices
    .map((index) => values[index])
    .filter((value) => typeof value === "number" && Number.isFinite(value));
  if (picked.length === 0) return null;
  return [Math.min(...picked) - range * margin, Math.max(...picked) + range * margin];
};

const isNeutral = (hex) => {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || "").trim());
  if (!match) return false;
  const [r, g, b] = match.slice(1).map((part) => parseInt(part, 16));
  return Math.max(r, g, b) - Math.min(r, g, b) < 24;
};

/**
 * Category colours of the theme palette (`p.series`) without its grey, which
 * would be mistaken for the grey of unclustered points.
 */
export const categoryColors = (p) => {
  const colors = (p?.series || []).filter((color) => !isNeutral(color));
  return colors.length > 0 ? colors : ["#0072b2"];
};

/** Colour of unclustered points (the palette's "other" grey). */
export const unclusteredColor = (p) => (p?.otherRgb ? `rgb(${p.otherRgb})` : "#aab0ba");

/** Colour of cluster `index` (0-based) or of the `index`-th cell line. */
export const categoryColor = (p, index) => {
  const colors = categoryColors(p);
  const i = Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;
  return colors[i % colors.length];
};

/** Display name of a dataset id (registry name when known, else the id). */
export const datasetDisplayName = (id, datasetList) => {
  if (id === null || id === undefined || id === "") return "";
  const entry = (datasetList || []).find((item) => item?.id === id);
  return entry?.name || String(id);
};

/**
 * "Computed on <dataset> (perturbations)" for a result: on-the-fly results
 * carry `dataset` and `dataType`, precomputed maps `cell_lines`.
 */
export const resultSourceText = (graphData, datasetList) => {
  if (!graphData) return "";
  const lines = Array.isArray(graphData.cell_lines) ? graphData.cell_lines : [];
  if (lines.length > 0) {
    return "Map of " + lines.map((id) => datasetDisplayName(id, datasetList)).join(", ");
  }
  if (!graphData.dataset) return "";
  const what =
    graphData.dataType === "genes" ? " (measured genes)" : graphData.dataType === "pert" ? " (perturbations)" : "";
  return "Computed on " + datasetDisplayName(graphData.dataset, datasetList) + what;
};

const METHOD_PREFIX ={ pca: "PC", umap: "UMAP", tsne: "t-SNE", mde: "MDE" };

/**
 * Axis title prefix. Precomputed maps carry their method in `graphData.method`
 * ("PCA+MDE", "UMAP", "tSNE"); other results follow the selected module.
 */
export const axisPrefixFor = (graphData, currentModule) => {
  const method = String(graphData?.method || "").toLowerCase().replace(/[^a-z+]/g, "");
  if (method) {
    if (method.includes("mde")) return "MDE";
    if (method.includes("umap")) return "UMAP";
    if (method.includes("tsne")) return "t-SNE";
    if (method.includes("pca")) return "PC";
  }
  return METHOD_PREFIX[String(currentModule || "").toLowerCase()] || "Component";
};

/**
 * Index of the result a precomputation task returned (`filename`) in the
 * listing; the newest (index 0 of a newest-first listing) when it is missing.
 */
export const computedResultIndex = (results, filename) => {
  if (!Array.isArray(results) || results.length === 0) return 0;
  if (filename) {
    const index = results.findIndex((item) => item?.filename === filename);
    if (index >= 0) return index;
  }
  return 0;
};
