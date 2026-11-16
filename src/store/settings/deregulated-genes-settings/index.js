import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  topNGenes: 500,
  minPerturbations: 2,
  minPerturbationsType: "number", // "number" or "percentage" (set from the one field: "3" or "30%")
  zScoreThreshold: 2.0,
  requireSameDirection: true,
  minDatasets: 2,
  selectedDatasets: [],
  directionMode: "downstream",
  filterBlacklistEnabled: true,
};

export const deregulatedGenesSettingsSlice = createSlice({
  name: "deregulatedGenes",
  initialState,
  reducers: {
    deregulatedGenesSettingsChanged: (state, action) => {
      const { settingName, newValue } = action.payload;
      state[settingName] = newValue;
    },
  },
});

export const { deregulatedGenesSettingsChanged } =
  deregulatedGenesSettingsSlice.actions;

const deregulatedGenesSettingsReducer = deregulatedGenesSettingsSlice.reducer;

export { deregulatedGenesSettingsReducer };
