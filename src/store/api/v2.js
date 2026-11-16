/**
 * Calls to /api/v1 endpoints that have no legacy equivalent.
 * The analysis modules use the legacy /getData endpoint (store/api/index.js).
 */
import Axios from "axios";

import { SERVER_ADDRESS, API_V1_PREFIX, isDevEnv } from "./config";
import { toLegacyComparison } from "../../utils/cellCycle";

const debugError = (...args) => {
  if (isDevEnv) {
    console.error(...args);
  }
};

/**
 * Cell-cycle comparison of one perturbation with its batch-matched controls, in the shape the
 * Expression Analyzer reads: { target, control, deltas, bins }. Backed by
 * /cellcycle/datasets/{id}/perturbations/{target} (API/utils/cellcycle.py). Rejects with a
 * readable message when the dataset has no single-cell phase calls or does not perturb the gene.
 */
export const fetchCellCycleComparisonV2 = async ({ datasetKey, target } = {}) => {
  let data;
  try {
    const response = await Axios.get(
      `${SERVER_ADDRESS}${API_V1_PREFIX}/cellcycle/datasets/${encodeURIComponent(datasetKey)}/perturbations/${encodeURIComponent(target)}`
    );
    data = response.data;
  } catch (error) {
    debugError("Failed to fetch cell-cycle comparison:", error);
    if (error?.response?.status === 404) throw new Error("No cell-cycle data for this gene in this dataset");
    throw new Error(error?.response?.data?.error?.message || error?.message || "Cell-cycle data unavailable");
  }
  return toLegacyComparison(data);
};
