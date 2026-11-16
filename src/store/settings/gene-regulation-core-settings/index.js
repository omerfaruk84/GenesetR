import { createSlice } from "@reduxjs/toolkit";

/**
 * Settings of the gene regulation network pages. /gene-regulation (one
 * dataset, the one selected in the sidebar) and /gene-regulation-enhanced
 * (several datasets) share the page, the engine (expandGeneEnhanced) and these
 * settings; each route keeps its own slice made by `makeRegulationSlice`.
 *
 * Applied when the network is (re)built: selectedGene, the datasets,
 * zFilter, corrFilter, networkSize and the raw caps, combineMethod, weights.
 * Applied instantly to the shown network: the show* toggles, simplifiedView,
 * hideNonspecific, minNeighbours, nodeStyle.
 */

/** Caps sent to the API for each network size (top-k values are per sign). */
export const NETWORK_SIZES = {
  S: { label: "Small", topkUpstream: 15, topkDownstream: 25, corrTopk: 15, secondTopk: 5, maxNodes: 80, maxEdges: 300 },
  M: { label: "Medium", topkUpstream: 30, topkDownstream: 50, corrTopk: 30, secondTopk: 8, maxNodes: 200, maxEdges: 800 },
  L: { label: "Large", topkUpstream: 60, topkDownstream: 100, corrTopk: 60, secondTopk: 12, maxNodes: 400, maxEdges: 2000 },
};

export const SIZE_KEYS = ["topkUpstream", "topkDownstream", "corrTopk", "secondTopk", "maxNodes", "maxEdges"];

const { label: _ignored, ...MEDIUM } = NETWORK_SIZES.M;

export const regulationDefaults = {
  selectedGene: "ATF4",
  // applied on Run
  zFilter: 1.5,
  corrFilter: 0.1,
  networkSize: "M", // "S" | "M" | "L" | "custom" (then the raw values below are used)
  ...MEDIUM,
  combineMethod: "weighted_mean", // "weighted_mean" | "median"
  // applied instantly
  showUpstream: true,
  showDownstream: true,
  showCorrelated: true,
  showSecondOrder: true,
  simplifiedView: false,
  hideNonspecific: false,
  minNeighbours: 1,
  nodeStyle: "category", // "category" | "degree" | "knockdown" | "neighbourCount"
};

/** Settings that only change what is shown (no new request). */
export const DISPLAY_KEYS = [
  "showUpstream", "showDownstream", "showCorrelated", "showSecondOrder",
  "simplifiedView", "hideNonspecific", "minNeighbours", "nodeStyle",
];

const positiveInt = (value, fallback) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) && number >= 0 ? number : fallback;
};

/** A weight the API accepts: a positive finite number, otherwise 1 (blank input, NaN, 0). */
export const cleanWeight = (value) => {
  const number = Number(value);
  return value !== "" && value !== null && Number.isFinite(number) && number > 0 ? Math.min(number, 100) : 1;
};

/** Thresholds and caps of a network request (expandGeneEnhanced). */
export const networkRequestParams = (settings = {}) => {
  const preset = NETWORK_SIZES[settings.networkSize];
  const size = {};
  SIZE_KEYS.forEach((key) => {
    size[key] = preset ? preset[key] : positiveInt(settings[key], MEDIUM[key]);
  });
  const z = Number(settings.zFilter);
  const r = Number(settings.corrFilter);
  return {
    filter: Number.isFinite(z) && z > 0 ? z : regulationDefaults.zFilter,
    corrFilter: Number.isFinite(r) && r > 0 && r < 1 ? r : regulationDefaults.corrFilter,
    topk_upstream: size.topkUpstream,
    topk_downstream: size.topkDownstream,
    corr_topk: size.corrTopk,
    second_topk: size.secondTopk,
    max_nodes: Math.max(2, size.maxNodes),
    max_edges: size.maxEdges,
  };
};

/** Slice `name` with the shared settings plus `extraState` and `extraReducers`. */
export const makeRegulationSlice = (name, extraState = {}, extraReducers = {}) =>
  createSlice({
    name,
    initialState: { ...regulationDefaults, ...extraState },
    reducers: {
      // `${name}SettingsChanged` is the action applySnapshot (store/urlState.js) dispatches
      [`${name}SettingsChanged`]: (state, action) => {
        const { settingName, newValue } = action.payload;
        state[settingName] = newValue;
      },
      ...extraReducers,
    },
  });

export const geneRegulationCoreSettingsSlice = makeRegulationSlice("geneRegulationCore");

export const { geneRegulationCoreSettingsChanged } = geneRegulationCoreSettingsSlice.actions;

const geneRegulationCoreSettingsReducer = geneRegulationCoreSettingsSlice.reducer;

export { geneRegulationCoreSettingsReducer };
