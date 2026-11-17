/**
 * Page headers of the analysis modules: the H1 and one short paragraph that
 * `ModuleIntro` shows, plus the lines folded under "More about this page".
 * The empty state of a page and its result view use the same entry, so the
 * name of a module is the same everywhere.
 */
export const MODULE_INTROS = {
  correlation: {
    title: "Correlation",
    description:
      "Clusters a gene list by how alike the genes' knock-down profiles (or expression responses) are, in one dataset or several. Click a cluster of the map to save it as a gene list or test it for enrichment.",
    features: [
      "Pearson, Spearman or Kendall correlation",
      "Rows and columns clustered with the distance and linkage you choose",
      "Several datasets can be combined into one map",
    ],
  },
  dr: {
    title: "Dimensionality reduction",
    description:
      "Places the genes of a list on a two-dimensional map with PCA, UMAP, t-SNE or MDE, so that genes whose knock-downs (or expression responses) are alike sit close together, and finds clusters on the map.",
    features: [
      "Clusters found with HDBSCAN, each testable for enrichment",
      "Select a group of points with the brush to save it as a gene list",
    ],
  },
  heatmap: {
    title: "Heatmap",
    description:
      "Shows the z-scores of chosen genes under chosen perturbations, with rows and columns clustered. Click a cluster to save it as a gene list or test it for enrichment.",
    features: [
      "Clustering of rows and columns with your choice of distance and linkage",
      "Colour scale with an automatic or a fixed range",
      "Export as PNG or SVG, the clusters as a table",
    ],
  },
  genesignature: {
    title: "Gene signature",
    description:
      "Scores every perturbation by a gene signature you write as a formula (+ for genes that should go up, - for genes that should go down) and ranks the perturbations that switch the signature on or off.",
    features: [
      "One dataset, or several datasets ranked together",
      "Genes whose responses resemble the signature, to refine it",
      "Search published signatures (MSigDB) or the signatures other users saved",
    ],
  },
  deregulatedGenes: {
    title: "Deregulated genes",
    description:
      "Finds the genes that a set of perturbations changes in common: how many of the perturbations change each gene, in which direction, and by how much on average.",
    features: [
      "Frequency: the share of the perturbations that change the gene",
      "Several datasets can be combined into one table",
    ],
  },
  expressionAnalyzer: {
    title: "Expression analyzer",
    description:
      "Starts from one gene: what changes when it is knocked down, which knock-downs change it, and which genes and knock-downs behave like it.",
    features: [
      "Effects of the knock-down: the genes it raises or lowers (downstream)",
      "Perturbed by: the knock-downs that raise or lower the gene (upstream)",
      "Cell-cycle impact of the knock-down, where the dataset has cell-cycle calls",
    ],
  },
  multidatasetComparison: {
    title: "Multi-dataset comparison",
    description:
      "Puts one gene's effects side by side in the genome-wide datasets: the genes its knock-down changes and the knock-downs that change it, with averages and how well the datasets agree.",
  },
  pathfinder: {
    title: "Path Explorer",
    description:
      "Finds knock-down paths between the genes of your list: an arrow from A to B means that knocking down A changes B in the expected direction. Use it to explain a signature from your own experiment.",
    features: [
      "First list: the genes you expect to go down (starting points); second list: the genes you expect to go up (used only as targets)",
      "Depth 2 also finds paths through one gene in between",
      "Combines several datasets (links found in all of them, or in any)",
      "Marks genes with broad effects in the dataset, and can add interactions from BioGRID",
    ],
  },
  geneRegulation: {
    title: "Gene regulation",
    description:
      "Draws the network around one gene: the knock-downs that change it (upstream) and the genes its knock-down changes (downstream), in one dataset or combined over several.",
  },
};
