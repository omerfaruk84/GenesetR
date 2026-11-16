import { makeRegulationSlice } from "../gene-regulation-core-settings";

/**
 * /gene-regulation-enhanced: the gene regulation network over several
 * datasets. Same settings as /gene-regulation plus the datasets and their
 * weights (see ../gene-regulation-core-settings).
 */
export const geneRegulationEnhancedSettingsSlice = makeRegulationSlice(
  "geneRegulationEnhanced",
  {
    selectedExperiments: ["K562gwps"],
    experimentWeights: [1],
  },
  {
    addExperiment: (state, action) => {
      const { experimentId, weight } = action.payload;
      if (!state.selectedExperiments.includes(experimentId)) {
        state.selectedExperiments.push(experimentId);
        state.experimentWeights.push(weight ?? 1);
      }
    },
    removeExperiment: (state, action) => {
      const index = state.selectedExperiments.indexOf(action.payload.experimentId);
      if (index !== -1) {
        state.selectedExperiments.splice(index, 1);
        state.experimentWeights.splice(index, 1);
      }
    },
    updateExperimentWeight: (state, action) => {
      const { experimentId, weight } = action.payload;
      const index = state.selectedExperiments.indexOf(experimentId);
      if (index !== -1) {
        // kept as typed (it may be blank while editing); cleaned when the request is built
        while (state.experimentWeights.length < state.selectedExperiments.length) state.experimentWeights.push(1);
        state.experimentWeights[index] = weight;
      }
    },
  }
);

export const {
  geneRegulationEnhancedSettingsChanged,
  addExperiment,
  removeExperiment,
  updateExperimentWeight,
} = geneRegulationEnhancedSettingsSlice.actions;

const geneRegulationEnhancedSettingsReducer = geneRegulationEnhancedSettingsSlice.reducer;

export { geneRegulationEnhancedSettingsReducer };
