import { DR_METHOD_KEYS, ROUTES, drMethodKey } from "../../common/routes";
import { createSlice } from "@reduxjs/toolkit";
import { toast } from "@oliasoft-open-source/react-ui-library";
import {
  runHeatMap,
  runPcaGraphCalc,
  runCorrCalc,
  runCorrCalcMultiDataset,
  runUMAPGraphCalc,
  runMdeGraphCalc,
  runtSNEGraphCalc,
  runGeneRegulation,
  runGeneRegulationEnhanced,
  runGeneExp,
  runPathFinderCalc,
  runGeneSignature,
  runMultiDatasetComparison,
  runDeregulatedGenes,
  runDeregulatedGenesMultiDataset,
  cancelTask,
  isTaskCancelledError,
  normalizeSignatureFormula,
  inFlightTaskIds,
} from "../api";
import { ModulePathNames } from "./enums";

const sanitizeInvalidJsonNumbers = (input) => {
  if (typeof input !== "string") {
    return input;
  }

  let sanitized = "";
  let inString = false;
  let escaping = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (!escaping && char === '"') {
      inString = !inString;
      sanitized += char;
      continue;
    }

    if (char === "\\" && !escaping) {
      escaping = true;
      sanitized += char;
      continue;
    }

    if (escaping) {
      escaping = false;
      sanitized += char;
      continue;
    }

    if (!inString) {
      if (input.startsWith("-Infinity", i)) {
        sanitized += "null";
        i += 8;
        continue;
      }
      if (input.startsWith("Infinity", i)) {
        sanitized += "null";
        i += 7;
        continue;
      }
      if (input.startsWith("NaN", i)) {
        sanitized += "null";
        i += 2;
        continue;
      }
    }

    sanitized += char;
  }

  return sanitized;
};

// Cache key of a signature: the formula exactly as it is sent ("A B" is A+B,
// "AB" is one gene), upper-cased because the backend ignores case.
export const normalizeGeneSignatureFormula = (value = "") =>
  normalizeSignatureFormula(value).toUpperCase();

// Datasets of a multi-dataset signature run that are computed at the same time
const GENE_SIGNATURE_PARALLEL = 2;

const MAX_GENE_SIGNATURE_CACHE_ENTRIES = 25;

const parseResultPayload = ({ result, module }) => {
  try {
    if (typeof result === "string") {
      try {
        return JSON.parse(result);
      } catch (parseError) {
        // Only payloads with NaN/Infinity need the (slow, memory hungry)
        // character-by-character rewrite; valid JSON is parsed directly.
        return JSON.parse(sanitizeInvalidJsonNumbers(result));
      }
    }

    if (typeof result === "object" && result !== null) {
      return result;
    }

    return {};
  } catch (error) {
    console.error(`JSON parsing failed for ${module}:`, error);
    return {};
  }
};

const resultState = {
  result: null,
  running: false,
  progressMessage: null,
  progressPercentage: null,
  taskId: null, // Store task ID for cancellation
  // Settings the stored result was calculated with (set by modules that need
  // to issue follow-up requests for exactly the same inputs).
  requestParams: null,
  // Message of the last failed run; shown on the page until the next run.
  error: null,
};

const initialState = {
  pcaGraph: { ...resultState },
  mdeGraph: { ...resultState },
  umapGraph: { ...resultState },
  tsneGraph: { ...resultState },
  geneRegulationGraph: { ...resultState },
  geneRegulationEnhancedGraph: { ...resultState },
  pathFinderGraph: { ...resultState },
  corrCluster: { ...resultState },
  heatmapGraph: { ...resultState },
  enrichmentResults: { ...resultState },
  genesignatureGraph: { ...resultState },
  genesignatureMultiDataset: { ...resultState },
  genesignatureSimilarGraph: { ...resultState },
  geneExpressionGraph: { ...resultState },
  multiDatasetComparison: { ...resultState },
  precomputedDrGraph: { ...resultState },
  deregulatedGenesGraph: { ...resultState },
  deregulatedGenesMultiDataset: { ...resultState },
  geneSignatureCache: {},
  geneSignatureCacheOrder: [],
};

export const calculationResults = createSlice({
  name: "calcResults",
  initialState,
  reducers: {
    resultReceived: (state, action) => {
      //console.log(action);
      const { result, module, requestParams } = action.payload;
      if (!module || !state[module]) {
        console.warn("resultReceived: unknown result module", module);
        return;
      }
      const parsedResult = parseResultPayload({ result, module });
      
      state[module].result = parsedResult;
      state[module].running = false;
      state[module].error = null;
      if (requestParams !== undefined) {
        state[module].requestParams = requestParams;
      }
      // Clear progress when calculation completes
      state[module].progressMessage = null;
      state[module].progressPercentage = null;
    },
    calcRunningChanged: (state, action) => {
      //console.log(state, action);
      const { module, status } = action.payload;
      if (!module || !state[module]) return;
      state[module].running = status;
      if (status) state[module].error = null;
      // Clear progress when calculation starts or stops
      if (!status) {
        state[module].progressMessage = null;
        state[module].progressPercentage = null;
      }
    },
    calcFailed: (state, action) => {
      const { module, message } = action.payload;
      if (!module || !state[module]) return;
      state[module].running = false;
      state[module].error = message || "The calculation failed.";
      state[module].progressMessage = null;
      state[module].progressPercentage = null;
    },
    progressUpdateReceived: (state, action) => {
      const { module, message, percentage } = action.payload;
      if (!module || !state[module]) return;
      state[module].progressMessage = message;
      state[module].progressPercentage = percentage;
    },
    clearResult: (state, action) => {
      const { module } = action.payload;
      if (state[module]) {
        state[module].result = null;
        state[module].running = false;
        state[module].progressMessage = null;
        state[module].progressPercentage = null;
        state[module].taskId = null;
        state[module].requestParams = null;
      }
    },
    taskStarted: (state, action) => {
      const { module, taskId } = action.payload;
      if (state[module]) {
        state[module].taskId = taskId;
        state[module].running = true;
      }
    },
    taskCancelled: (state, action) => {
      const { module } = action.payload;
      if (state[module]) {
        state[module].running = false;
        state[module].progressMessage = null;
        state[module].progressPercentage = null;
        state[module].taskId = null;
      }
    },
    setGeneSignatureCache: (state, action) => {
      const { formulaKey, datasetId, data } = action.payload || {};
      if (!formulaKey || !datasetId || !data) return;
      if (!state.geneSignatureCache[formulaKey]) {
        state.geneSignatureCache[formulaKey] = {};
      }
      state.geneSignatureCache[formulaKey][datasetId] = data;

      const cacheKey = `${formulaKey}::${datasetId}`;
      state.geneSignatureCacheOrder = (state.geneSignatureCacheOrder || []).filter(
        (existing) => existing !== cacheKey
      );
      state.geneSignatureCacheOrder.push(cacheKey);

      while (
        state.geneSignatureCacheOrder.length > MAX_GENE_SIGNATURE_CACHE_ENTRIES
      ) {
        const oldestKey = state.geneSignatureCacheOrder.shift();
        if (!oldestKey) break;
        const [oldFormulaKey, oldDatasetId] = oldestKey.split("::");
        if (!oldFormulaKey || !oldDatasetId) continue;
        if (state.geneSignatureCache?.[oldFormulaKey]) {
          delete state.geneSignatureCache[oldFormulaKey][oldDatasetId];
          if (Object.keys(state.geneSignatureCache[oldFormulaKey]).length === 0) {
            delete state.geneSignatureCache[oldFormulaKey];
          }
        }
      }
    },
  },
});

const calculationResultsReducer = calculationResults.reducer;

export const { 
  resultReceived, 
  calcRunningChanged, 
  calcFailed,
  progressUpdateReceived, 
  clearResult,
  taskStarted,
    taskCancelled,
    setGeneSignatureCache,
  } = calculationResults.actions;

// Every calculation gets a sequence number per result module. A response is
// only stored when it belongs to the most recent request for that module, so a
// slow earlier request can never overwrite the result of a newer one.
const latestRequestIds = {};
const beginRequest = (key) => {
  latestRequestIds[key] = (latestRequestIds[key] || 0) + 1;
  return latestRequestIds[key];
};
const isLatestRequest = (key, requestId) => latestRequestIds[key] === requestId;

// A cached per-dataset gene signature result that can be reused (failed
// attempts are cached as `{ _error: true }` and must be recalculated).
const isUsableGeneSignatureCacheEntry = (entry) => !!entry && !entry._error;

const normalizeDatasetIds = (datasets = []) => {
  if (!Array.isArray(datasets)) return [];
  return datasets
    .map((ds) => {
      if (typeof ds === "object" && ds !== null) return ds.id || ds.value || String(ds);
      return String(ds);
    })
    .filter(Boolean);
};

// Bumped by Cancel: a running multi-dataset loop stops starting new datasets.
let multiRunEpoch = 0;
// Bumped by every multi-dataset run: only the newest one owns the running state.
let multiRunSeq = 0;

// `requestId`: the request runCalculation began for the gene-signature module;
// an automatic run (new datasets ticked) begins its own. Only while it is the
// newest request may this run put its primary dataset on screen, as for the
// single-dataset runs (an older run finishing late must not overwrite a newer one).
const runGeneSignatureMultiSelection = ({ requestId } = {}) => async (dispatch, getState) => {
  const epoch = multiRunEpoch;
  const graphModule = ModulePathNames[ROUTES.GENESIGNATURE];
  const ownRequest = requestId ?? beginRequest(graphModule);
  multiRunSeq += 1;
  const seq = multiRunSeq;
  const isCurrent = () => epoch === multiRunEpoch && isLatestRequest(graphModule, ownRequest);
  const {
    settings: { core, genesignature },
    calcResults,
  } = getState();

  const selectedDatasets = normalizeDatasetIds(genesignature?.selectedDatasets || []);
  if (selectedDatasets.length < 2) return;
  const primaryDatasetId = selectedDatasets[0];

  const signature = (core?.signatureFormula || "").trim();
  if (!signature) return;

  const formulaKey = normalizeGeneSignatureFormula(signature);
  const cacheForFormula = calcResults?.geneSignatureCache?.[formulaKey] || {};
  // Datasets without a usable cached result (never calculated, or failed last time)
  const missing = selectedDatasets.filter(
    (ds) => !isUsableGeneSignatureCacheEntry(cacheForFormula?.[ds])
  );

  // Keep the single-dataset result in sync with the current signature when the
  // primary dataset is served from the cache (it is not requested again below).
  const cachedPrimary = cacheForFormula?.[primaryDatasetId];
  if (
    isUsableGeneSignatureCacheEntry(cachedPrimary) &&
    !missing.includes(primaryDatasetId) &&
    calcResults?.[ModulePathNames[ROUTES.GENESIGNATURE]]?.result !== cachedPrimary &&
    isCurrent()
  ) {
    dispatch(
      resultReceived({
        result: cachedPrimary,
        module: ModulePathNames[ROUTES.GENESIGNATURE],
      })
    );
  }

  if (missing.length === 0) return;

  dispatch(calcRunningChanged({ module: "genesignatureMultiDataset", status: true }));

  try {
    let next = 0;
    let done = 0;
    const report = () =>
      dispatch(
        progressUpdateReceived({
          module: "genesignatureMultiDataset",
          message: `Calculating gene signature (${done}/${missing.length} done)`,
          percentage: Math.round((done / Math.max(missing.length, 1)) * 100),
        })
      );
    report();
    // Compute and cache each dataset (silent: no per-dataset running/progress
    // flicker); the primary dataset also becomes the single-dataset result.
    const worker = async () => {
      while (next < missing.length && epoch === multiRunEpoch && seq === multiRunSeq) {
        const datasetId = missing[next];
        next += 1;
        await dispatch(
          fetchGeneSignatureDataset({
            datasetId,
            formulaKey,
            setPrimaryResult: datasetId === primaryDatasetId,
            silent: true,
            isCurrent,
          })
        );
        done += 1;
        report();
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(GENE_SIGNATURE_PARALLEL, missing.length) }, worker)
    );

    if (!isCurrent()) return; // cancelled or superseded
    dispatch(
      progressUpdateReceived({
        module: "genesignatureMultiDataset",
        message: "Multi-dataset gene signature updated",
        percentage: 100,
      })
    );
  } finally {
    // A newer multi-dataset run owns the running state (Cancel clears it itself)
    if (seq === multiRunSeq) {
      dispatch(calcRunningChanged({ module: "genesignatureMultiDataset", status: false }));
    }
  }
};

const runCalculation = (module) => async (dispatch, getState) => {
  const { settings } = getState();
  const {
    core,
    pca,
    heatMap,
    umap,
    mde,
    tsne,  
    geneRegulationCore,
    geneRegulationEnhanced,
    clustering,
    correlation,
    pathfinder,
    expressionanalyzer,
    multidatasetComparison,
    genesignature,
  } = settings;



  /**
   * Will change the status of the running simulation for a specific module
   * and if the calc is already running will disable the run calc button
   */
  const isGeneSignatureMultiDataset =
    module === ROUTES.GENESIGNATURE &&
    Array.isArray(genesignature?.selectedDatasets) &&
    genesignature.selectedDatasets.length > 1;

  const resultModule =
    module === ROUTES.DR
      ? ModulePathNames[drMethodKey(core.currentModule)]
      : ModulePathNames[module];

  if (!resultModule) {
    console.warn("runCalculation: no result module for", module, core.currentModule);
    return;
  }

  // Only the most recent request for a module may store its result / clear its state
  const requestId = beginRequest(resultModule);
  const isStale = () => !isLatestRequest(resultModule, requestId);
  const deliver = (payload) => {
    if (isStale()) return null;
    return dispatch(resultReceived(payload));
  };

  if (module === ROUTES.DR) {
    dispatch(
      calcRunningChanged({
        module: ModulePathNames[drMethodKey(core.currentModule)],
        status: true,
      })
    );
  } else if (isGeneSignatureMultiDataset) {
    // Multi-dataset runs manage their own running/progress state via `runGeneSignatureMultiSelection`
    // to avoid flicker from pre-setting or clearing module state here.
  } else {
    dispatch(
      calcRunningChanged({ module: ModulePathNames[module], status: true })
    );
  }

  /**
   * Wrapping all the switch block in a trycatch, to be able to catch any http error
   * that might occur and to reset the running stats for the specifc module
   */
  try {
    switch (module) {
      case ROUTES.DR: {
        if (core.currentModule === "pca") {
          const result = await runPcaGraphCalc(core, pca, clustering);
          return deliver({ result, module: ModulePathNames[DR_METHOD_KEYS.PCA] });
        } else if (core.currentModule === "mde") {
          const result = await runMdeGraphCalc(core, mde, clustering);
          return deliver({ result, module: ModulePathNames[DR_METHOD_KEYS.MDE] });
        } else if (core.currentModule === "tsne") {
          const result = await runtSNEGraphCalc(core, tsne, clustering);
          return deliver({ result, module: ModulePathNames[DR_METHOD_KEYS.TSNE] });
        } else if (core.currentModule === "umap") {
          const result = await runUMAPGraphCalc(core, umap, clustering);
          return deliver({ result, module: ModulePathNames[DR_METHOD_KEYS.UMAP] });
        }
        break;
      }
      case ROUTES.GENE_REGULATION: {
        const result = await runGeneRegulation(core, geneRegulationCore);
        return deliver({ result, module: ModulePathNames[module] });
      }
      case ROUTES.GENE_REGULATION_ENHANCED: {
        const result = await runGeneRegulationEnhanced(core, geneRegulationEnhanced);
        return deliver({ result, module: ModulePathNames[module] });
      }
      case ROUTES.PATHFINDER: {
        const result = await runPathFinderCalc(core, pathfinder);
        return deliver({ result, module: ModulePathNames[module] });
      }
      case ROUTES.HEATMAP: {
        const result = await runHeatMap(core, heatMap);
        return deliver({ result, module: ModulePathNames[module] });
      }
      case ROUTES.CORRELATION: {
        // Nothing ticked means the active dataset (as on the other pages)
        const ticked = Array.isArray(correlation?.selectedDatasets)
          ? correlation.selectedDatasets.filter(Boolean)
          : [];
        const corrSettings = {
          ...correlation,
          selectedDatasets: ticked.length ? ticked : [core.cellLine.id],
        };

        // Check if multiple datasets are selected
        if (corrSettings.selectedDatasets.length > 1) {
          // Prepare core params for multi-dataset mode
          const multiCore = {
            ...core,
            selectedDatasets: corrSettings.selectedDatasets,
          };
          const multiCorr = {
            ...corrSettings,
            combineMethod: corrSettings.combineMethod || "average",
          };
          const result = await runCorrCalcMultiDataset(multiCore, multiCorr);
          return deliver({
            result,
            module: ModulePathNames[module],
            requestParams: {
              multiDataset: true,
              datasets: [...corrSettings.selectedDatasets],
              core: {
                dataType: core.dataType,
                targetGeneList: core.targetGeneList,
                cellLine: { ...core.cellLine },
              },
              correlation: { ...multiCorr },
            },
          });
        } else {
          // Single dataset mode - use the selected dataset
          const singleCore = {
            ...core,
            cellLine: {
              ...core.cellLine,
              id: corrSettings.selectedDatasets[0],
            },
          };
          const result = await runCorrCalc(singleCore, corrSettings);
          return deliver({
            result,
            module: ModulePathNames[module],
            requestParams: {
              multiDataset: false,
              datasets: [...corrSettings.selectedDatasets],
              core: {
                dataType: core.dataType,
                targetGeneList: core.targetGeneList,
                cellLine: { ...singleCore.cellLine },
              },
              correlation: { ...corrSettings },
            },
          });
        }
      }
      case ROUTES.EXPRESSIONANALYZER: {
        const result = await runGeneExp(core, expressionanalyzer);
        return deliver({
          result,
          module: ModulePathNames[module],
          // The page labels the result with these, not with the current sidebar
          requestParams: { datasetId: core.cellLine.id, gene: expressionanalyzer.selectedGene },
        });
      }
      case ROUTES.GENESIGNATURE: {
        // Clear downstream multi-dataset results when starting a new gene signature calculation
        dispatch(clearResult({ module: "genesignatureMultiDataset" }));
        dispatch(clearResult({ module: "genesignatureSimilarGraph" }));

        const selectedDatasets = genesignature?.selectedDatasets || [];

        if (Array.isArray(selectedDatasets) && selectedDatasets.length > 1) {
          await dispatch(runGeneSignatureMultiSelection({ requestId }));
          return;
        }

        const primaryDatasetId = selectedDatasets[0] || core.cellLine.id;
        const singleCore = {
          ...core,
          cellLine: {
            ...core.cellLine,
            id: primaryDatasetId,
          },
        };

        const result = await runGeneSignature(singleCore);
        if (isStale()) return;
        dispatch(resultReceived({ result, module: ModulePathNames[module] }));

        // Cache the primary dataset result for reuse in multi-dataset aggregation
        const formulaKey = normalizeGeneSignatureFormula(singleCore.signatureFormula);
        const parsedResult = parseResultPayload({
          result,
          module: ModulePathNames[module],
        });
        dispatch(
          setGeneSignatureCache({
            formulaKey,
            datasetId: primaryDatasetId,
            data: parsedResult,
          })
        );
        return;
      }
      case ROUTES.DEREGULATED_GENES: {
        // Clear downstream multi-dataset results when starting a new deregulated genes calculation
        dispatch(clearResult({ module: "deregulatedGenesMultiDataset" }));

        const deregulatedGenesSettings = getState().settings.deregulatedGenes;
        const selectedDatasets = deregulatedGenesSettings.selectedDatasets || [];

        // If user selected specific datasets, use the first one as the active dataset for the single-dataset run
        const singleCore = selectedDatasets.length > 0
          ? { ...core, cellLine: { ...core.cellLine, id: selectedDatasets[0] } }
          : core;

        if (selectedDatasets.length <= 1) {
          const result = await runDeregulatedGenes(singleCore, deregulatedGenesSettings);
          if (isStale()) return;
          dispatch(resultReceived({ result, module: ModulePathNames[module] }));
          return;
        }

        // Several datasets: one multi-dataset run. Its per-dataset results hold
        // the first dataset's table, which is therefore not computed twice.
        dispatch(calcRunningChanged({ module: "deregulatedGenesMultiDataset", status: true }));
        let multiResult;
        try {
          multiResult = await runDeregulatedGenesMultiDataset(singleCore, deregulatedGenesSettings);
        } catch (multiErr) {
          if (!isStale()) {
            dispatch(calcRunningChanged({ module: "deregulatedGenesMultiDataset", status: false }));
          }
          throw multiErr;
        }
        if (isStale()) return;
        const parsedMulti = parseResultPayload({ result: multiResult, module: "deregulatedGenesMultiDataset" });
        const perDataset = parsedMulti?.datasets || {};
        const requestedIds = normalizeDatasetIds(selectedDatasets);
        const firstId = requestedIds.find((id) => perDataset[id]) || Object.keys(perDataset)[0];
        const single = firstId
          ? perDataset[firstId]
          : { results: [], heatmap_data: null, metadata: { dataset: requestedIds[0], errors: parsedMulti?.metadata?.errors } };
        dispatch(resultReceived({ result: single, module: ModulePathNames[module] }));
        dispatch(resultReceived({ result: parsedMulti, module: "deregulatedGenesMultiDataset" }));
        return;
      }
      case ROUTES.MULTIDATASET_COMPARISON: {
        const result = await runMultiDatasetComparison(core, multidatasetComparison);
        return deliver({ result, module: ModulePathNames[module] });
      }
      default: {
        dispatch(
          calcRunningChanged({ module: ModulePathNames[module], status: false })
        );
      }
    }
  } catch (error) {
    // A newer request for this module is in flight: it owns the running state
    // and the user is no longer interested in this outcome.
    if (isStale()) return;

    dispatch(calcRunningChanged({ module: resultModule, status: false }));

    // Cancelled by the user: not an error.
    if (isTaskCancelledError(error)) return;

    // Handle standardized error format from API
    const errorMessage = error.code 
      ? `${error.code}: ${error.message}` 
      : error.message || "An unknown error occurred";
    
    dispatch(calcFailed({ module: resultModule, message: error.message || errorMessage }));
    toast({
      message: {
        type: "Error",
        icon: true,
        content: "Calculation failed",
        details: errorMessage,
      },
    });
  }
};

// `isCurrent` (multi-dataset runs): false once a newer request or Cancel has
// replaced the run; the primary result is then cached but not put on screen.
const fetchGeneSignatureDataset = ({ datasetId, formulaKey, setPrimaryResult = false, silent = false, isCurrent = () => true }) => async (
  dispatch,
  getState
) => {
  const {
    settings: { core },
    calcResults,
  } = getState();

  if (!datasetId) {
    return null;
  }

  const normalizedKey = formulaKey || normalizeGeneSignatureFormula(core.signatureFormula);
  const cachedEntry =
    calcResults?.geneSignatureCache?.[normalizedKey]?.[datasetId] || null;
  // A cached failure is not a result: calculate it again.
  const cached = isUsableGeneSignatureCacheEntry(cachedEntry) ? cachedEntry : null;

  if (cached) {
    if (setPrimaryResult && isCurrent()) {
      dispatch(
        resultReceived({
          result: cached,
          module: ModulePathNames[ROUTES.GENESIGNATURE],
        })
      );
    }
    return cached;
  }

  const coreForDataset = {
    ...core,
    cellLine: {
      ...core.cellLine,
      id: datasetId,
    },
  };

  try {
    const result = await runGeneSignature(coreForDataset, silent ? { disableModuleTracking: true } : {});
    const parsedResult = parseResultPayload({
      result,
      module: ModulePathNames[ROUTES.GENESIGNATURE],
    });

    dispatch(
      setGeneSignatureCache({
        formulaKey: normalizedKey,
        datasetId,
        data: parsedResult,
      })
    );

    if (setPrimaryResult && isCurrent()) {
      dispatch(
        resultReceived({
          result: parsedResult,
          module: ModulePathNames[ROUTES.GENESIGNATURE],
        })
      );
    }

    return parsedResult;
  } catch (error) {
    if (silent) {
      if (isTaskCancelledError(error)) return null; // nothing to cache or clear
      const errorPayload = { _error: true, message: error?.message || "Failed to calculate" };
      // The single-dataset table of an earlier signature must not stay on
      // screen as if it belonged to this one.
      if (setPrimaryResult && isCurrent()) dispatch(clearResult({ module: ModulePathNames[ROUTES.GENESIGNATURE] }));
      dispatch(
        setGeneSignatureCache({
          formulaKey: normalizedKey,
          datasetId,
          data: errorPayload,
        })
      );
      return errorPayload;
    }
    toast({
      message: {
        type: "Error",
        icon: true,
        content: `Failed to calculate gene signature for ${datasetId}`,
        details: error.message,
      },
    });
    return null;
  } finally {
    // Clear running state that was set via taskStarted inside getData
    if (!silent) {
      dispatch(calcRunningChanged({ module: "genesignatureGraph", status: false }));
    }
  }
};

/**
 * Cancel a running calculation task.
 */
// Result modules whose requests belong to the same run as a page's own module
const RELATED_MODULES = {
  genesignatureGraph: ["genesignatureMultiDataset", "genesignatureSimilarGraph"],
  deregulatedGenesGraph: ["deregulatedGenesMultiDataset"],
};

const cancelCalculation = (module) => async (dispatch, getState) => {
  const state = getState();
  const moduleName = module === ROUTES.DR
    ? ModulePathNames[drMethodKey(state.settings.core.currentModule)]
    : ModulePathNames[module];
  const modules = [moduleName, ...(RELATED_MODULES[moduleName] || [])];

  // Every task still waited on for this run: the tracked one of each module and
  // the silent ones (one dataset each of a multi-dataset run).
  const taskIds = new Set();
  modules.forEach((name) => {
    if (state.calcResults[name]?.taskId) taskIds.add(state.calcResults[name].taskId);
    inFlightTaskIds(name).forEach((id) => taskIds.add(id));
  });
  multiRunEpoch += 1; // stop multi-dataset loops from starting more datasets
  modules.forEach((name) => {
    beginRequest(name); // a late answer of the cancelled run is dropped
    dispatch(taskCancelled({ module: name }));
    dispatch(calcRunningChanged({ module: name, status: false }));
  });

  if (taskIds.size === 0) return;
  const outcomes = await Promise.allSettled([...taskIds].map((id) => cancelTask(id)));
  const failed = outcomes.filter((outcome) => outcome.status === "rejected");
  if (failed.length === 0) {
    toast({
      message: {
        type: "Info",
        icon: true,
        content: "Calculation cancelled",
        details: taskIds.size > 1 ? `${taskIds.size} running tasks were cancelled.` : "The calculation has been cancelled.",
      },
    });
  } else {
    toast({
      message: {
        type: "Error",
        icon: true,
        content: "Failed to cancel calculation",
        details: failed[0].reason?.message || "Could not cancel the calculation.",
      },
    });
  }
};

export {
  calculationResultsReducer,
  runCalculation,
  fetchGeneSignatureDataset,
  runGeneSignatureMultiSelection,
  cancelCalculation,
};
