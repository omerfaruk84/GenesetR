import { DR_METHOD_KEYS, ROUTES } from "../../common/routes";

const ModulePathNames = {
  [DR_METHOD_KEYS.PCA]: "pcaGraph",
  [DR_METHOD_KEYS.MDE]: "mdeGraph",
  [DR_METHOD_KEYS.UMAP]: "umapGraph",
  [DR_METHOD_KEYS.TSNE]: "tsneGraph",
  [ROUTES.GENE_REGULATION]: "geneRegulationGraph",
  [ROUTES.GENE_REGULATION_ENHANCED]: "geneRegulationEnhancedGraph",
  [ROUTES.EXPRESSIONANALYZER]: "geneExpressionGraph",
  [ROUTES.PATHFINDER]: "pathFinderGraph",
  [ROUTES.CORRELATION]: "corrCluster",
  [ROUTES.HEATMAP]: "heatmapGraph",
  [ROUTES.GENESIGNATURE]: "genesignatureGraph",
  [ROUTES.MULTIDATASET_COMPARISON]: "multiDatasetComparison",
  [ROUTES.DEREGULATED_GENES]: "deregulatedGenesGraph",
};

export { ModulePathNames };
