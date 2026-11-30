import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { ROUTES, drMethodKey } from "../../common/routes";
import { ModulePathNames } from "./enums";

// Key of the example picture of each module page (public/images/modules)
const PREVIEW_KEYS = {
  [ROUTES.CORRELATION]: "correlation",
  [ROUTES.DR]: "dr",
  [ROUTES.HEATMAP]: "heatmap",
  [ROUTES.GENESIGNATURE]: "genesignature",
  [ROUTES.DEREGULATED_GENES]: "deregulated-genes",
  [ROUTES.EXPRESSIONANALYZER]: "expressionanalyzer",
  [ROUTES.MULTIDATASET_COMPARISON]: "multidataset-comparison",
  [ROUTES.PATHFINDER]: "pathfinder",
  [ROUTES.GENE_REGULATION]: "gene-regulation",
  [ROUTES.GENE_REGULATION_ENHANCED]: "gene-regulation",
};

/**
 * State of the analysis of the page on screen (the pages with the settings
 * sidebar): { module, hasResult, running, previewKey }. `module` is null on a
 * page that has no analysis result in the store.
 */
export const usePageResult = () => {
  const { pathname } = useLocation();
  const currentModule = useSelector((state) => state.settings?.core?.currentModule);
  const module = pathname === ROUTES.DR ? ModulePathNames[drMethodKey(currentModule)] : ModulePathNames[pathname];
  const hasResult = useSelector((state) => !!(module && state.calcResults?.[module]?.result));
  const running = useSelector((state) => !!(module && state.calcResults?.[module]?.running));
  return { module: module || null, hasResult, running, previewKey: PREVIEW_KEYS[pathname] || null };
};
