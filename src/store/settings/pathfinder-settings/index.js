import { createSlice } from '@reduxjs/toolkit';

// Defaults of the request settings match the backend (API/tasks/pathfinder.py)
const initialState = {
  upgeneList: '',
  // request settings
  cutoff: 3,
  depth: 1,
  BioGridData: true,
  selectedDatasets: [],
  combinationStrategy: 'intersection',
  // display settings
  hideNonspecific: false,
  layout: 'none', // hierarchical (dagre) for small networks, circular above DAGRE_MAX_NODES
  maxNodes: 1000, // Maximum number of nodes to display to prevent crashes
  // advanced display settings
  minNeighbourCount: 0,
  showLabels: 0,
  repulsion: 100,
  maxNodeSize: 35,
};

export const pathfinderSettingsSlice = createSlice({
  name: 'pathfinder',
  initialState,
  reducers: {
    pathfinderSettingsChanged: (state, action) => {
      const { settingName, newValue } = action.payload;
      state[settingName] = newValue;
    }
  },
});

export const {
  pathfinderSettingsChanged,
} = pathfinderSettingsSlice.actions;

const pathfinderSettingsReducer = pathfinderSettingsSlice.reducer;

/**
 * Datasets a path search runs on: the ticked ones, else the active dataset
 * (the same rule as the request builder in store/api).
 */
export const pathfinderDatasets = (core, pathfinder) => {
  const ticked = (pathfinder?.selectedDatasets || []).map((ds) =>
    typeof ds === 'object' && ds !== null ? String(ds.value || ds.id) : String(ds)
  );
  if (ticked.length > 0) return [...new Set(ticked)];
  return core?.cellLine?.id ? [String(core.cellLine.id)] : [];
};

const truthy = (value) => value === true || String(value).toLowerCase() === 'true';

/**
 * Names of the request settings that differ from the ones that produced
 * `params` (the `params` block of a result); [] when they match or the result
 * carries no params.
 */
export const changedRequestSettings = (params, core, pathfinder) => {
  if (!params) return [];
  const changed = [];
  if (Number(params.cutoff) !== Number(pathfinder?.cutoff)) changed.push('z cutoff');
  if (Number(params.depth) !== Number(pathfinder?.depth)) changed.push('depth');
  const now = pathfinderDatasets(core, pathfinder);
  const then = params.datasets || [];
  if (now.length !== then.length || now.some((ds) => !then.includes(ds))) changed.push('datasets');
  if (then.length > 1 && (params.combinationStrategy || 'intersection') !== (pathfinder?.combinationStrategy || 'intersection')) {
    changed.push('combination');
  }
  if (params.BioGridData !== undefined && truthy(params.BioGridData) !== truthy(pathfinder?.BioGridData)) {
    changed.push('BioGRID');
  }
  return changed;
};

export {pathfinderSettingsReducer };
