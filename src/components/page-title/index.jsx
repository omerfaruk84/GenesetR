import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { ROUTES, normalizePath } from "../../common/routes";

// Browser-tab titles of the pages that do not set one themselves (pages about
// one object, such as a gene or a drug, put its name in the title).
const TITLES = {
  [ROUTES.HOME]: "GeneSetR: Perturb-seq screens in one place",
  [ROUTES.CORRELATION]: "Correlation",
  [ROUTES.DR]: "Dimensionality reduction",
  [ROUTES.HEATMAP]: "Heatmap",
  [ROUTES.GENESIGNATURE]: "Gene signature",
  [ROUTES.DEREGULATED_GENES]: "Deregulated genes",
  [ROUTES.EXPRESSIONANALYZER]: "Expression analyzer",
  [ROUTES.MULTIDATASET_COMPARISON]: "Multi-dataset comparison",
  [ROUTES.PATHFINDER]: "Path Explorer",
  [ROUTES.GENE_REGULATION]: "Gene regulation",
  [ROUTES.GENE_REGULATION_ENHANCED]: "Gene regulation",
  [ROUTES.GENELISTCOMPARE]: "Gene lists",
  [ROUTES.DATASETS]: "Datasets",
  [ROUTES.UPLOAD_DATASET]: "Upload a dataset",
  [ROUTES.PROJECT_SIGNATURE]: "Project my signature",
  [ROUTES.ABOUTUS]: "Help",
  [ROUTES.GENE]: "Explore a gene",
  [ROUTES.DRUG]: "Explore a drug",
};

/**
 * Sets the title of the browser tab from the route, so that tabs, bookmarks
 * and the history tell the pages apart. Rendered before the pages: a page that
 * sets a more specific title in its own effect wins.
 */
const PageTitle = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const title = TITLES[normalizePath(pathname)];
    if (!title) return;
    document.title = pathname === ROUTES.HOME ? title : `${title} – GeneSetR`;
  }, [pathname]);
  return null;
};

export { PageTitle };
