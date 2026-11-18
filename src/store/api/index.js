//ignore TSC error
/* eslint-disable */
// @ts-nocheck
import Axios from "axios";
import { get, set } from "../safeIdb";
import { cacheStamp, isStampFresh, isUsableSet, metaKey } from "../geneListCache";
import { store } from "../store";
import { progressUpdateReceived } from "../results";
// Import WebSocket support at the top
import { waitForTaskCompletion, cancelTask, isTaskCancelledError } from "./websocket";

import { SERVER_ADDRESS, isDevEnv } from "./config";
import { cleanWeight, networkRequestParams } from "../settings/gene-regulation-core-settings";

// Backend address (configured in ./config.js, REACT_APP_API_URL)
const SERVER_ADRESS = SERVER_ADDRESS;

const debugLog = (...args) => {
  if (isDevEnv) {
    console.log(...args);
  }
};

const debugError = (...args) => {
  if (isDevEnv) {
    console.error(...args);
  }
};


// Mapping from request type to module name
const requestToModuleMap = {
  "PCAGraph": "pcaGraph",
  "MDEGraph": "mdeGraph",
  "UMAPGraph": "umapGraph",
  "tSNEGraph": "tsneGraph",
  "expandGene": "geneRegulationGraph",
  "expandGeneEnhanced": "geneRegulationEnhancedGraph",
  "findPath": "pathFinderGraph",
  "corrCluster": "corrCluster",
  "corrClusterMultiDataset": "corrCluster",
  "heatMap": "heatmapGraph",
  "calcGeneSignature": "genesignatureGraph",
  "geneExpression": "geneExpressionGraph",
  "multiDatasetComparison": "multiDatasetComparison",
  "calcDeregulatedGenes": "deregulatedGenesGraph",
  "calcDeregulatedGenesMultiDataset": "deregulatedGenesMultiDataset",
};

/**
 * Convert a free-text gene list (new lines, spaces, commas or semicolons) into
 * the ";"-separated string the backend expects.
 */
const toGeneListParam = (value) =>
  value
    ? String(value).replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
    : "";

// Minimum size of the optional gene subset (second sidebar list). Shorter lists
// are ignored and all genes are used; the backend applies the same rule to
// correlations (API/tasks/correlation.py) and the sidebar says so.
export const MIN_TARGET_GENES = 10;

/** Number of genes in a list typed with any separator (as the requests split it). */
export const countGenes = (value) => {
  const list = toGeneListParam(value);
  return list ? list.split(";").length : 0;
};
const DR_MIN_TARGET_GENES = MIN_TARGET_GENES;

// Embeddings are drawn in 2-D or 3-D: compute exactly as many axes as shown.
const embeddingDim = (core) => (core?.graphType === "3D" ? 3 : 2);

/**
 * Optional gene subset (second list in the sidebar) a dimensionality reduction
 * is restricted to. Returns `{ targetList }` or `{}` when no usable list is given.
 * A DR result added as a dataset holds coordinates (components as rows), not
 * genes, so it never takes a gene subset.
 */
export const drTargetListParam = (core) => {
  if (core?.cellLine?.isDrResult === true) return {};
  const targetList = toGeneListParam(core?.targetGeneList);
  if (!targetList) return {};
  return targetList.split(";").length >= DR_MIN_TARGET_GENES ? { targetList } : {};
};

/**
 * Normalise a gene signature formula ("A+B-C") before it is sent.
 * White space / new lines / commas / semicolons are treated as "+", but never
 * next to a minus sign: "A - B" must stay "A-B" (B is subtracted); it must not
 * become "A+-+B", which the backend would read as "+B".
 */
const normalizeSignatureFormula = (value) =>
  String(value || "")
    .trim()
    .replace(/[\s,;]+/g, "+")
    .replace(/\++/g, "+")
    .replace(/-+/g, "-")
    .replace(/\+?-\+?/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\++/, "")
    .replace(/[+-]+$/, "");

/**
 * The pathfinder task historically compared these flags with the string "True".
 * Always send that exact spelling, whatever the UI state holds (a boolean after
 * the checkbox was toggled, "True"/"False" strings initially).
 */
const toPythonBoolString = (value) =>
  value === true || String(value).toLowerCase() === "true" ? "True" : "False";

// The last request sent for each result module, kept so the user can copy it
// as an API call (see components/share-menu).
const lastRequests = {};
const getLastRequest = (moduleName) => lastRequests[moduleName] || null;

// Task ids still being waited on, per result module (including silent
// requests that are not tracked in Redux, e.g. one dataset of a multi-dataset
// run), so that Cancel can stop all of them.
const inFlight = {};
export const inFlightTaskIds = (moduleName) => [...(inFlight[moduleName] || [])];

const getData = async (body, moduleName = null, options = {}) => {
  const disableModuleTracking = !!options.disableModuleTracking;
  let inFlightEntry = null;
  try {
    // Determine module name from request type if not provided
    let trackedModuleName = moduleName;
    if (!disableModuleTracking && !trackedModuleName && body?.request) {
      moduleName = requestToModuleMap[body.request];
      trackedModuleName = moduleName;
    }
    const requestModule = trackedModuleName || requestToModuleMap[body?.request];
    if (requestModule && body) lastRequests[requestModule] = { ...body };

    const response = await Axios.post(
      SERVER_ADRESS + "/getData",
      {
        body: JSON.stringify(body),
      }
    );

    const { task_id } = response.data;
    debugLog(`Task created: ${task_id} for ${body.request}`);
    if (requestModule && task_id) {
      inFlight[requestModule] = inFlight[requestModule] || new Set();
      inFlight[requestModule].add(task_id);
      inFlightEntry = [requestModule, task_id];
    }

    // Store task ID in Redux for cancellation support
    if (!disableModuleTracking && trackedModuleName && store && store.dispatch) {
      try {
        const resultsModule = await import("../results");
        if (resultsModule.taskStarted) {
          store.dispatch(resultsModule.taskStarted({ module: trackedModuleName, taskId: task_id }));
        }
      } catch (e) {
        // Ignore if taskStarted not available (backward compatibility)
        debugLog("Could not dispatch taskStarted:", e);
      }
    }

    // Use WebSocket with polling fallback for better performance
    // Options: { useWebSocket: true, fallbackToPolling: true, useVersionedEndpoint: false }
    // Legacy /getData endpoint uses /tasks/{task_id}, not /api/v1/tasks/{task_id}
    const defaultOptions = {
      useWebSocket: true,
      fallbackToPolling: true,
      useVersionedEndpoint: false, // Legacy endpoint format
      ...options,
    };

    return await waitForTaskCompletion(task_id, disableModuleTracking ? null : trackedModuleName, defaultOptions);
  } catch (error) {
    if (isTaskCancelledError(error)) {
      // The caller cancelled this task; nothing went wrong.
      throw error;
    }

    debugError("Error in getData:", error);

    if (error.response?.status === 429) {
      const retryAfter = Number(error.response.headers?.["retry-after"]);
      const waitHint = Number.isFinite(retryAfter) && retryAfter > 0
        ? ` Please try again in ${Math.ceil(retryAfter)} seconds.`
        : " Please wait a moment and try again.";
      const rateError = new Error(
        (error.response.data?.error?.message || "Too many requests.") + waitHint
      );
      rateError.code = error.response.data?.error?.code || "RATE_LIMITED";
      throw rateError;
    }

    // Handle standardized error format
    if (error.response?.data?.error) {
      const apiError = error.response.data.error;
      const errorMessage = apiError.message || "An error occurred";
      const fullError = new Error(errorMessage);
      fullError.code = apiError.code;
      fullError.details = apiError.details;
      throw fullError;
    }
    
    throw error;
  } finally {
    if (inFlightEntry) inFlight[inFlightEntry[0]]?.delete(inFlightEntry[1]);
  }
};

const runPcaGraphCalc = async (core, pca, clustering) => {
  const body = {
    geneList: core.peturbationList
      ? core.peturbationList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    dataType: core.dataType,
    cell_line: core.cellLine.id,
    ...drTargetListParam(core),
    numcomponents: pca.numberOfComponents,
    min_cluster_size: clustering.minimumClusterSize,
    clusteringMetric: clustering.clusteringMetric,
    clusteringMethod: clustering.clusteringMethod,
    minimumSamples: clustering.minimumSamples,
    clusterSelectionEpsilon: clustering.clusterSelectionEpsilon,
    // Clusters are found on the axes the graph shows (PCA keeps more)
    clusterDims: embeddingDim(core),
    retType: 0,
    request: "PCAGraph",
  };
  return await getData(body);
};

const runMdeGraphCalc = async (core, mde, clustering) => {
  const body = {
    geneList: core.peturbationList
      ? core.peturbationList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    dataType: core.dataType,
    cell_line: core.cellLine.id,
    ...drTargetListParam(core),

    numcomponents: embeddingDim(core),
    PreprocessingMethod: mde.preprocessingMethod,
    pyMdeConstraint: mde.pyMdeConstraint,
    repulsiveFraction: mde.repulsiveFraction,

    min_cluster_size: clustering.minimumClusterSize,
    clusteringMetric: clustering.clusteringMetric,
    clusteringMethod: clustering.clusteringMethod,
    minimumSamples: clustering.minimumSamples,
    clusterSelectionEpsilon: clustering.clusterSelectionEpsilon,
    // Clusters are found on the axes the graph shows (PCA keeps more)
    clusterDims: embeddingDim(core),
    retType: 0,
    request: "MDEGraph",
  };

  return await getData(body);
};

const runUMAPGraphCalc = async (core, umap, clustering) => {
  const body = {
    geneList: core.peturbationList
      ? core.peturbationList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    dataType: core.dataType,
    cell_line: core.cellLine.id,
    ...drTargetListParam(core),

    numcomponents: embeddingDim(core),
    n_neighbors: umap.n_neighbors,
    min_dist: umap.min_dist,
    metric: umap.metric,

    min_cluster_size: clustering.minimumClusterSize,
    clusteringMetric: clustering.clusteringMetric,
    clusteringMethod: clustering.clusteringMethod,
    minimumSamples: clustering.minimumSamples,
    clusterSelectionEpsilon: clustering.clusterSelectionEpsilon,
    // Clusters are found on the axes the graph shows (PCA keeps more)
    clusterDims: embeddingDim(core),
    retType: 0,
    request: "UMAPGraph",
  };
  return await getData(body);
};

const runtSNEGraphCalc = async (core, tsne, clustering) => {
  const body = {
    geneList: core.peturbationList
      ? core.peturbationList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    dataType: core.dataType,
    cell_line: core.cellLine.id,
    ...drTargetListParam(core),

    numcomponents: embeddingDim(core),
    // Sent under both names: the backend reads "early_exaggeration"
    early_exaggeration: tsne.earlyExaggeration,
    earlyExaggeration: tsne.earlyExaggeration,
    perplexity: tsne.perplexity,
    metric: tsne.metric,
    learning_rate: tsne.learning_rate,
    n_iter: tsne.n_iter,

    min_cluster_size: clustering.minimumClusterSize,
    clusteringMetric: clustering.clusteringMetric,
    clusteringMethod: clustering.clusteringMethod,
    minimumSamples: clustering.minimumSamples,
    clusterSelectionEpsilon: clustering.clusterSelectionEpsilon,
    // Clusters are found on the axes the graph shows (PCA keeps more)
    clusterDims: embeddingDim(core),
    retType: 0,
    request: "tSNEGraph",
  };
  return await getData(body);
};

const runPathFinderCalc = async (core, pathfinder) => {
  debugLog(core, pathfinder)
  
  // Extract selected datasets, ensuring we have an array of IDs
  let selectedDatasets = pathfinder.selectedDatasets || [];
  if (Array.isArray(selectedDatasets)) {
    selectedDatasets = selectedDatasets.map((ds) => {
      if (typeof ds === 'object' && ds !== null) {
        return ds.value || ds.id || String(ds);
      }
      return String(ds);
    });
  }
  
  // If no datasets selected, use the current one
  if (selectedDatasets.length === 0 && core.cellLine?.id) {
    selectedDatasets = [core.cellLine.id];
  }
  selectedDatasets = [...new Set(selectedDatasets)];

  const body = {
    downgeneList: core.peturbationList
      ?.replaceAll(/[\s,;\r\n]+/g, ";")
      .split(";")
      .filter(Boolean)
      .join(";"),
    dataType: core.dataType,
    cell_line: core.cellLine.id,
    selectedDatasets: selectedDatasets,
    combinationStrategy: pathfinder.combinationStrategy || 'intersection',
    upgeneList: core.targetGeneList?.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";"),
    // Z-score cutoff from the sidebar (3, the backend default, when it is not set)
    cutoff: Number(pathfinder.cutoff) > 0 ? Number(pathfinder.cutoff) : 3,
    depth: Number(pathfinder.depth) === 2 ? 2 : 1,
    BioGridData: toPythonBoolString(pathfinder.BioGridData),

    retType: 0,
    request: "findPath",
  };
  return await getData(body);
};

const runCorrCalc = async (core, corr, options = {}) => {
  const body = {
    geneList: core.peturbationList
      ? core.peturbationList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    dataType: core.dataType,
    cell_line: core.cellLine.id,
    targetList: core.targetGeneList
      ?.replaceAll(/[\s,;\r\n]+/g, ";")
      .split(";")
      .filter(Boolean)
      .join(";"),
    row_distance: corr.row_distance,
    column_distance: corr.column_distance,
    row_linkage: corr.row_linkage,
    column_linkage: corr.column_linkage,
    // Symmetric matrix: cluster both axes on the raw correlations
    axis: "both",
    normalize: false,
    write_original: corr.write_original,
    processtype: corr.corrType === "pearson" ? "pearson" : "spearman",
    retType: 0,
    request: "corrCluster",
  };
  return await getData(body, null, options);
};

const runCorrCalcMultiDataset = async (core, corr, options = {}) => {
  // Ensure datasets is an array of strings
  let datasets = core.selectedDatasets || [];
  if (Array.isArray(datasets)) {
    datasets = datasets.map((ds) => {
      if (typeof ds === 'object' && ds !== null) {
        return ds.id || ds.value || String(ds);
      }
      return String(ds);
    });
  }
  
  const body = {
    geneList: core.peturbationList
      ? core.peturbationList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    dataType: core.dataType,
    datasets: datasets,
    combineMethod: corr.combineMethod || "average",
    targetList: core.targetGeneList
      ? core.targetGeneList.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";")
      : "",
    row_distance: corr.row_distance,
    column_distance: corr.column_distance,
    row_linkage: corr.row_linkage,
    column_linkage: corr.column_linkage,
    // Symmetric matrix: cluster both axes on the raw correlations
    axis: "both",
    normalize: false,
    write_original: corr.write_original,
    processtype: corr.corrType === "pearson" ? "pearson" : "spearman",
    request: "corrClusterMultiDataset",
  };
  
  debugLog('Multi-dataset correlation body:', body);
  return await getData(body, null, options);
};

const runHeatMap = async (core, heatMap) => {
  const geneList = core.peturbationList?.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";") || "";
  const targetList = core.targetGeneList?.replaceAll(/[\s,;\r\n]+/g, ";").split(";").filter(Boolean).join(";") || "";

  const body = {
    //dataType: core.dataType,
    cell_line: core.cellLine.id,
    geneList: geneList,
    targetList: targetList,
    row_distance: heatMap.row_distance,
    column_distance: heatMap.column_distance,
    row_linkage: heatMap.row_linkage,
    column_linkage: heatMap.column_linkage,
    // Both axes are clustered on the z-scores as they are: min-max scaling
    // each gene first inflated genes that hardly change.
    axis: "both",
    normalize: false,
    request: "heatMap",
  };
  return await getData(body);
};

// Both network pages run the same engine (expandGeneEnhanced): /gene-regulation
// with the sidebar's dataset as its only experiment, /gene-regulation-enhanced
// with the datasets picked on the page.
const regulationBody = (settings, experiments, weights) => ({
  gene: settings.selectedGene,
  experiments,
  exp_weights: experiments.map((_, index) => cleanWeight(weights?.[index])),
  combine: settings.combineMethod === "median" ? "median" : "weighted_mean",
  ...networkRequestParams(settings),
  request: "expandGeneEnhanced",
});

const runGeneRegulation = async (core, geneRegulationCore) =>
  await getData(regulationBody(geneRegulationCore, [core.cellLine.id], [1]), "geneRegulationGraph");

const runGeneRegulationEnhanced = async (core, geneRegulationEnhanced) =>
  await getData(
    regulationBody(
      geneRegulationEnhanced,
      geneRegulationEnhanced.selectedExperiments || [core.cellLine.id],
      geneRegulationEnhanced.experimentWeights
    ),
    "geneRegulationEnhancedGraph"
  );

const runGeneSignature = async (core, options = {}) => {
  const body = {
    formula: normalizeSignatureFormula(core.signatureFormula),
    cell_line: core.cellLine.id,
    request: "calcGeneSignature",
  };
  return await getData(body, null, options);
};

const runDeregulatedGenes = async (core, deregulatedGenesSettings) => {
  const body = {
    perturbation_list: core.peturbationList
      ?.replaceAll(/[\s,;\r\n]+/g, ";")
      .split(";")
      .filter(Boolean)
      .join(";"),
    cell_line: core.cellLine.id,
    top_n_genes: deregulatedGenesSettings.topNGenes,
    min_perturbations: deregulatedGenesSettings.minPerturbations,
    min_perturbations_type: deregulatedGenesSettings.minPerturbationsType,
    z_score_threshold: deregulatedGenesSettings.zScoreThreshold,
    require_same_direction: deregulatedGenesSettings.requireSameDirection,
    direction_mode: deregulatedGenesSettings.directionMode,
    request: "calcDeregulatedGenes",
  };
  return await getData(body);
};

const runDeregulatedGenesMultiDataset = async (core, deregulatedGenesSettings) => {
  const body = {
    perturbation_list: core.peturbationList
      ?.replaceAll(/[\s,;\r\n]+/g, ";")
      .split(";")
      .filter(Boolean)
      .join(";"),
    datasets: (deregulatedGenesSettings.selectedDatasets || [])
      .map((ds) => (ds && typeof ds === "object" ? ds.id || ds.value : ds))
      .filter(Boolean),
    top_n_genes: deregulatedGenesSettings.topNGenes,
    min_perturbations: deregulatedGenesSettings.minPerturbations,
    min_perturbations_type: deregulatedGenesSettings.minPerturbationsType,
    z_score_threshold: deregulatedGenesSettings.zScoreThreshold,
    require_same_direction: deregulatedGenesSettings.requireSameDirection,
    // an empty field means "all selected datasets"
    min_datasets: Number.isFinite(Number(deregulatedGenesSettings.minDatasets)) && Number(deregulatedGenesSettings.minDatasets) >= 1
      ? Math.round(Number(deregulatedGenesSettings.minDatasets))
      : (deregulatedGenesSettings.selectedDatasets || []).length || 2,
    direction_mode: deregulatedGenesSettings.directionMode,
    request: "calcDeregulatedGenesMultiDataset",
  };
  return await getData(body);
};

const runGeneExp = async (core, geneExp) => {
  const body = {
    gene: geneExp.selectedGene,
    cell_line: core.cellLine.id,
    targetList: geneExp.targetList
      ?.replaceAll(/[\s,;\r\n]+/g, ";")
      .split(";")
      .filter(Boolean)
      .join(";"),
    correlationType: geneExp.corrType,
    request: "geneExpression",
  };
  return await getData(body);
};

const fetchDatasets = async (sessionId = null) => {
  try {
    const url = sessionId
      ? `${SERVER_ADRESS}/getDatasets?session_id=${sessionId}`
      : `${SERVER_ADRESS}/getDatasets`;

    const response = await Axios.get(url);
    return response.data.datasets;
  } catch (error) {
    debugError("Failed to fetch datasets: ", error);
    return [];
  }
};

const fetchWholeGenomeDatasets = async () => {
  try {
    const response = await Axios.get(SERVER_ADRESS + "/getWholeGenomeDatasets");
    return response.data.datasets;
  } catch (error) {
    debugError("Failed to fetch whole genome datasets: ", error);
    return [];
  }
};

/**
 * Whole-genome screens of the dataset list, without the merged ones
 * (`derived`: intersect, Union), which would count the same screens twice.
 */
export const comparisonDatasetIds = (datasetList) =>
  (Array.isArray(datasetList) ? datasetList : [])
    .filter((dataset) => dataset?.isWholeGenome && !dataset?.derived)
    .map((dataset) => dataset.id);

const runMultiDatasetComparison = async (core, multiDatasetSettings) => {
  let datasetIds = comparisonDatasetIds(core?.datasetList);
  if (!datasetIds.length) {
    // The dataset list has not been loaded yet
    datasetIds = comparisonDatasetIds(await fetchWholeGenomeDatasets());
  }
  // Only the ticked screens (none ticked: all of them)
  const ticked = new Set(multiDatasetSettings?.selectedDatasets || []);
  if (ticked.size > 0) {
    const chosen = datasetIds.filter((id) => ticked.has(id));
    if (chosen.length > 0) datasetIds = chosen;
  }

  const body = {
    gene: multiDatasetSettings.selectedGene,
    targetList: multiDatasetSettings.targetList
      ?.replaceAll(/[\s,;\r\n]+/g, ";")
      .split(";")
      .filter(Boolean)
      .join(";"),
    correlationType: multiDatasetSettings.corrType,
    datasets: datasetIds,
    request: "multiDatasetComparison",
  };
  return await getData(body);
};

// Reads a cached gene set and its stamp; null when it is missing, unreadable
// or stale (store/geneListCache.js: time-to-live and format version).
const readFreshSet = async (key) => {
  try {
    const [value, stamp] = await Promise.all([get(key), get(metaKey(key))]);
    return isUsableSet(value) && isStampFresh(stamp) ? value : null;
  } catch (e) {
    debugError("Could not read the gene cache", key, e);
    return null;
  }
};

const writeSet = async (key, value) => {
  await set(key, value);
  await set(metaKey(key), cacheStamp());
};

// One download per dataset at a time: the gene list, the sidebar and the
// dataset selector all ask for the same sets when a dataset is chosen.
const geneListDownloads = {};

const updateGeneLists = (dataType) => {
  if (!dataType) return Promise.resolve();
  if (!geneListDownloads[dataType]) {
    geneListDownloads[dataType] = refreshGeneLists(dataType).finally(() => {
      delete geneListDownloads[dataType];
    });
  }
  return geneListDownloads[dataType];
};

const refreshGeneLists = async (dataType) => {
  try {
    const perturbKey = "geneList_" + dataType + "_perturb";
    const genesKey = "geneList_" + dataType + "_genes";
    const [perturbVal, genesVal] = await Promise.all([readFreshSet(perturbKey), readFreshSet(genesKey)]);
    if (perturbVal && genesVal) return;

    // Missing or stale: download and save them
    const response = await Axios.post(
      SERVER_ADRESS + "/getData",
      {
        body: JSON.stringify({
          dataset: dataType,
          request: "getAllGenes",
        })
      }
    );

    const result = response?.data?.result;
    if (result && Array.isArray(result.perturbations) && Array.isArray(result.genes)) {
      const perturbSet = new Set(result.perturbations.map((x) => x.split("_")[0].toUpperCase()));
      const genesSet = new Set(result.genes.map((x) => x.split("_")[0].toUpperCase()));
      await writeSet(perturbKey, perturbSet);
      await writeSet(genesKey, genesSet);
      debugLog("updateGeneLists: cached", dataType, "perturb=", perturbSet.size, "genes=", genesSet.size);
    } else {
      debugError("updateGeneLists: unexpected response shape", response?.data);
    }
  } catch (error) {
    debugError("Error updating gene lists:", error);
  }
};

let hugoDownload = null;

const fetchHugoGenes = () => {
  hugoDownload =
    hugoDownload ||
    refreshHugoGenes().finally(() => {
      hugoDownload = null;
    });
  return hugoDownload;
};

const refreshHugoGenes = async () => {
  const storedGenes = await readFreshSet("allHugoGenes");

  if (!storedGenes) {
    try {
      const response = await Axios.post(
        SERVER_ADRESS + "/getData",
        {
          body: JSON.stringify({
            request: "getHugoGenes",
          }),
        }
      );

      const genes = response?.data?.result;
      if (Array.isArray(genes) && genes.length > 0) {
        // Upper case, like the typed lists (HGNC writes C1orf109)
        await writeSet("allHugoGenes", new Set(genes.map((g) => String(g).toUpperCase())));
      } else {
        debugError("fetchHugoGenes: unexpected response shape", response?.data);
      }
    } catch (error) {
      debugError("Failed to fetch Hugo genes: ", error);
    }
  }
};

const fetchPrecomputedDR = async (params) => {
  try {
    const queryParams = new URLSearchParams();
    // If filename is provided, use it directly (most reliable method)
    if (params.filename) {
      queryParams.append("filename", params.filename);
    } else {
      // Otherwise, use parameter matching
      if (params.method) queryParams.append("method", params.method);
      if (params.hvg_strategy) queryParams.append("hvg_strategy", params.hvg_strategy);
      if (params.n_hvgs) queryParams.append("n_hvgs", params.n_hvgs.toString());
      if (params.cell_lines) queryParams.append("cell_lines", params.cell_lines);
    }

    const response = await Axios.get(
      `${SERVER_ADRESS}/getPrecomputedDR?${queryParams.toString()}`
    );

    return response.data;
  } catch (error) {
    debugError("Error fetching pre-computed DR:", error);
    throw error;
  }
};

const listPrecomputedDR = async () => {
  try {
    const response = await Axios.get(`${SERVER_ADRESS}/listPrecomputedDR`);

    return response.data.available_results || [];
  } catch (error) {
    debugError("Error listing pre-computed DR:", error);
    return [];
  }
};

// User Dataset Upload Functions
const uploadDataset = async ({ file, name, description, isZScored, isTransposed, sessionId }) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("name", name);
    formData.append("description", description || "");
    formData.append("is_z_scored", isZScored ? "true" : "false");
    formData.append("is_transposed", isTransposed ? "true" : "false");
    formData.append("session_id", sessionId);

    const response = await Axios.post(
      `${SERVER_ADRESS}/api/v1/upload/dataset`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data;
  } catch (error) {
    debugError("Failed to upload dataset:", error);

    // Handle error response
    if (error.response?.data?.error) {
      const apiError = error.response.data.error;
      throw new Error(apiError.message || "Upload failed");
    }

    if (error.response?.status === 413) {
      throw new Error("The file is too large to upload. The maximum size is 100 MB.");
    }
    if (error.response?.status === 429) {
      throw new Error("Too many requests. Please wait a moment and try again.");
    }

    throw error;
  }
};

const checkUploadProgress = async (uploadId, sessionId) => {
  try {
    const response = await Axios.get(
      `${SERVER_ADRESS}/api/v1/upload/${uploadId}/progress?session_id=${sessionId}`
    );

    return response.data;
  } catch (error) {
    debugError("Failed to check upload progress:", error);
    throw error;
  }
};

const getUserDatasets = async (sessionId) => {
  try {
    const response = await Axios.get(
      `${SERVER_ADRESS}/api/v1/upload/my-datasets?session_id=${sessionId}`
    );

    return response.data.datasets || [];
  } catch (error) {
    debugError("Failed to fetch user datasets:", error);
    return [];
  }
};

const deleteUserDataset = async (datasetId, sessionId) => {
  try {
    const response = await Axios.delete(
      `${SERVER_ADRESS}/api/v1/upload/dataset/${datasetId}?session_id=${sessionId}`
    );

    return response.data;
  } catch (error) {
    debugError("Failed to delete user dataset:", error);
    throw error;
  }
};

const deleteUserSession = async (sessionId) => {
  try {
    const response = await Axios.delete(
      `${SERVER_ADRESS}/api/v1/upload/session?session_id=${sessionId}`
    );

    return response.data;
  } catch (error) {
    debugError("Failed to delete user session:", error);
    throw error;
  }
};

const getSessionStats = async (sessionId) => {
  try {
    const response = await Axios.get(
      `${SERVER_ADRESS}/api/v1/upload/session/stats?session_id=${sessionId}`
    );

    return response.data;
  } catch (error) {
    debugError("Failed to fetch session stats:", error);
    throw error;
  }
};

/**
 * "Project my signature": compare a differential-expression signature with
 * the perturbations of the selected datasets (API tasks/signature_projection.py).
 *   signature: [[gene, value], ...]   datasets: [id, ...]   method: cosine | pearson | spearman
 * Resolves to the parsed result object.
 */
const runSignatureProjection = async ({ signature, datasets, method = "cosine", topN = 50 }) => {
  const body = { signature, datasets, method, top_n: topN, request: "projectSignature" };
  const result = await getData(body, "signatureProjection", { disableModuleTracking: true });
  return typeof result === "string" ? JSON.parse(result) : result;
};

// Export task cancellation function
export { cancelTask, isTaskCancelledError } from "./websocket";
export { getLastRequest, runSignatureProjection };
export { SERVER_ADDRESS } from "./config";

export {
  runPcaGraphCalc,
  runMdeGraphCalc,
  runUMAPGraphCalc,
  runtSNEGraphCalc,
  runCorrCalc,
  runCorrCalcMultiDataset,
  runPathFinderCalc,
  runGeneRegulation,
  runGeneRegulationEnhanced,
  runHeatMap,
  runGeneSignature,
  runDeregulatedGenes,
  runDeregulatedGenesMultiDataset,
  updateGeneLists,
  fetchHugoGenes,
  runGeneExp,
  runMultiDatasetComparison,
  fetchDatasets,
  fetchWholeGenomeDatasets,
  fetchPrecomputedDR,
  listPrecomputedDR,
  getData,
  normalizeSignatureFormula,
  // User dataset upload functions
  uploadDataset,
  checkUploadProgress,
  getUserDatasets,
  deleteUserDataset,
  deleteUserSession,
  getSessionStats,
};
