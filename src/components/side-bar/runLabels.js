import { ROUTES } from "../../common/routes";

/**
 * Label of the run button of each analysis page: a verb and what it makes,
 * in sentence case. The pages quote the same text in their hints.
 */
export const RUN_LABELS = {
  [ROUTES.CORRELATION]: "Run correlation",
  [ROUTES.HEATMAP]: "Draw heatmap",
  [ROUTES.GENESIGNATURE]: "Score signature",
  [ROUTES.DEREGULATED_GENES]: "Find deregulated genes",
  [ROUTES.EXPRESSIONANALYZER]: "Analyze expression",
  [ROUTES.MULTIDATASET_COMPARISON]: "Compare datasets",
  [ROUTES.PATHFINDER]: "Find paths",
  [ROUTES.GENE_REGULATION]: "Build network",
  [ROUTES.GENE_REGULATION_ENHANCED]: "Build network",
  // the methods of the dimensionality reduction page
  dr: {
    pca: "Run PCA",
    umap: "Run UMAP",
    tsne: "Run t-SNE",
    mde: "Run MDE",
  },
  default: "Run analysis",
};
