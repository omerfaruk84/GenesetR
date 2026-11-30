const ROUTES = Object.freeze({
  HOME: "/",
  GENE: "/gene",
  DRUG: "/drug",
  DATASETS: "/datasets",
  PROJECT_SIGNATURE: "/project-signature",
  TF_REGULATORS: "/tf-regulators",
  INTEGRATED: "/integrated",
  ATLAS: "/atlas",
  SCREEN: "/screen",
  INTERACTIONS: "/interactions",
  ASK: "/ask",
  PERMALINK: "/r",
  CORRELATION: "/correlation",
  DR: "/dr",
  GENE_REGULATION: "/gene-regulation",
  GENE_REGULATION_ENHANCED: "/gene-regulation-enhanced",
  HEATMAP: "/heatmap",
  PATHFINDER: "/pathfinder",
  GENESIGNATURE: "/genesignature",
  EXPRESSIONANALYZER: "/expressionanalyzer",
  GENELISTCOMPARE: "/genelists",
  MULTIDATASET_COMPARISON: "/multidataset-comparison",
  DEREGULATED_GENES: "/deregulated-genes",
  CELL_CYCLE: "/cell-cycle",
  UPLOAD_DATASET: "/upload-dataset",
  ABOUTUS: "/about",
  METHODS: "/methods",
});

/**
 * The methods of the dimensionality reduction page (ROUTES.DR, method in
 * `settings.core.currentModule`) are not routes. Their settings and results
 * are looked up by these keys ("/" + method, kept from the time they were
 * pages of their own): settings-selector, store/results ModulePathNames.
 */
const DR_METHOD_KEYS = Object.freeze({
  PCA: "/pca",
  MDE: "/mde",
  UMAP: "/umap",
  TSNE: "/tsne",
  PRECOMPUTED: "/precomputed",
});

/** Key of a DR method ("pca", "umap", ...) in DR_METHOD_KEYS. */
const drMethodKey = (method) => "/" + (method || "pca");

const normalizePath = (path) => {
  if (!path) {
    return "/";
  }
  if (path.length > 1 && path.endsWith("/")) {
    return path.slice(0, -1);
  }
  return path;
};

/**
 * This function will check the current path (url) and the navigation elements path
 * if they are equal then thats the active tab in the top bar, otherwise will return false
 * @param {string} currentPath Url current path
 * @param {string} navPath Nav element path
 * @returns Boolean
 */
export const isActiveTab = (currentPath, navPath) => {
  const normalizedCurrent = normalizePath(currentPath);
  const normalizedNav = normalizePath(navPath);

  if (normalizedNav === ROUTES.HOME) {
    return normalizedCurrent === ROUTES.HOME;
  }

  return (
    normalizedCurrent === normalizedNav ||
    normalizedCurrent.startsWith(`${normalizedNav}/`)
  );
};

export { ROUTES, DR_METHOD_KEYS, drMethodKey, normalizePath };
