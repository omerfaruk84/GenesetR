import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchDatasets } from "../../api";
import { firstGeneticDataset } from "../../../utils/perturbationKind";
const defaultGeneList = `TAF1C
  ACTR5
  UTP6
  RPS19
  GTF2E1
  RIMBP3B
  RCL1
  GEMIN4
  EIF1AD
  GSC2
  FBRS
  COPS3
  PAXBP1
  NAT10
  RPS21
  LAMTOR3
  CSTF3
  URB1
  CSNK2B
  TTC14
  SPATA5
  C22orf31
  VPS41
  SBDS
  TAF8
  TTC4
  WDR61
  ZNHIT3
  EIF3H
  LSM12
  KAT7
  RASL10A
  C19orf53
  CLNS1A
  RIMBP3
  MTOR
  YEATS2
  GEMIN7
  EIF4E
  SSRP1
  TAF12
  ATF4
  DKC1
  GGTLC2
  FBXO7
  PLA2G3
  PPRC1
  TAF5
  C1orf109
  WDR3
  EXOSC2
  ZMYND11
  UBXN7
  GPN2
  DGCR2
  CTBP2
  PRR14L
  MLST8
  DOHH
  YWHAH
  EXOSC10
  EFTUD2
  CTBP1
  NELFB
  RPS3
  HIRA
  EIF3F
  USP7
  NHP2
  NELFA
  NOP10
  PDPK1
  SPATA5L1
  RPTOR
  TAF4
  EIF5A
  WDR18
  SBNO1
  PRPF40A
  TPT1
  DHPS
  TAF2
  SETD1A
  SRRD`;

/** `id` and the ids of every DR result computed from it, directly or by chaining. */
const withDescendants = (results, id) => {
  const ids = new Set([id]);
  let size = 0;
  while (ids.size !== size) {
    size = ids.size;
    for (const d of results) {
      if (ids.has(d.parent)) ids.add(d.id);
    }
  }
  return ids;
};

const initialState = {
  currentModule: "pca",
  cellLine: {
        id: "K562gwps",
        name: "K562 Whole Genome",
        parent: 0,
        active: true,
        resultShape: "11258 8248",
        perturbationCount: 11258,
        geneCount: 8248,
        isMixscape: false,
        isWholeGenome: true
      },
  dataType: "pert",
  peturbationList: defaultGeneList,
  targetGeneList: "",
  // Formula of the Gene Signature page ("A+B-C"); kept apart from the second
  // gene list of the other pages, which is a plain list.
  signatureFormula: "",
  graphType: "2D",
  datasetList: [], // Will be populated from backend
  mixscapePerturbed: true,
  mixscapeAll: true,
  datasetAdded: false,
  lastTaskID: null,
  datasetsLoading: false,
  datasetsError: null,
  sessionId: null, // User session ID for uploaded datasets
  userUploadedDatasets: [], // User-uploaded datasets for current session
  // Dimensionality-reduction results the user added as datasets (DR chaining).
  // They only exist client side and are flagged with `isDrResult: true`.
  drResultDatasets: [],
};

// Async thunk to fetch datasets from backend
export const fetchDatasetsFromBackend = createAsyncThunk(
  'core/fetchDatasets',
  async (sessionId = null, { rejectWithValue }) => {
    try {
      const datasets = await fetchDatasets(sessionId);
      return datasets;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const coreSettingsSlice = createSlice({
  name: "core",
  initialState,
  reducers: {
    coreSettingsChanged: (state, action) => {
      const { settingName, newValue } = action.payload;
      state[settingName] = newValue;
    },
    setSessionId: (state, action) => {
      state.sessionId = action.payload;
    },
    addUserDataset: (state, action) => {
      // Add user dataset to the list if not already present
      const dataset = action.payload;
      const exists = state.userUploadedDatasets.find(d => d.id === dataset.id);
      if (!exists) {
        state.userUploadedDatasets.push(dataset);
        // Also add to main datasetList
        state.datasetList.push(dataset);
      }
    },
    addDrResultDataset: (state, action) => {
      const dataset = action.payload;
      if (!dataset || !dataset.id) return;
      state.drResultDatasets = (state.drResultDatasets || []).filter(
        (d) => d.id !== dataset.id
      );
      state.drResultDatasets.push({ ...dataset, isDrResult: true });
    },
    removeDrResultDataset: (state, action) => {
      const datasetId = action.payload;
      const all = state.drResultDatasets || [];
      // Remove the result and every result that was computed from it
      const toRemove = withDescendants(all, datasetId);
      state.drResultDatasets = all.filter((d) => !toRemove.has(d.id));
    },
    removeUserDataset: (state, action) => {
      const datasetId = action.payload;
      // Remove from user datasets
      state.userUploadedDatasets = state.userUploadedDatasets.filter(d => d.id !== datasetId);
      // Remove from main dataset list
      state.datasetList = state.datasetList.filter(d => d.id !== datasetId);
      // Dimensionality-reduction results computed from it (directly or by chaining) go too
      const all = state.drResultDatasets || [];
      const gone = withDescendants(all, datasetId);
      state.drResultDatasets = all.filter((d) => !gone.has(d.id));
      // If it (or one of its results) was the selected dataset, switch to default
      if (gone.has(state.cellLine?.id)) {
        const defaultDataset =
          firstGeneticDataset(state.datasetList) || state.datasetList.find(d => !d.isUserUploaded);
        if (defaultDataset) {
          state.cellLine = defaultDataset;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDatasetsFromBackend.pending, (state) => {
        state.datasetsLoading = true;
        state.datasetsError = null;
      })
      .addCase(fetchDatasetsFromBackend.fulfilled, (state, action) => {
        state.datasetsLoading = false;
        const datasets = Array.isArray(action.payload) ? action.payload : [];
        state.datasetList = datasets;
        // Separate user-uploaded datasets
        state.userUploadedDatasets = datasets.filter(d => d.isUserUploaded === true);
        // Update cellLine to first available dataset if current one doesn't exist
        // (a selected DR result only exists client side and is left alone)
        if (datasets.length > 0 && state.cellLine?.isDrResult !== true) {
          const currentExists = datasets.find(dataset => dataset.id === state.cellLine.id);
          if (!currentExists) {
            // never land on a drug dataset by default
            state.cellLine = firstGeneticDataset(datasets) || datasets[0];
          } else {
            // Update cellLine with latest data from backend
            state.cellLine = currentExists;
          }
        }
      })
      .addCase(fetchDatasetsFromBackend.rejected, (state, action) => {
        state.datasetsLoading = false;
        state.datasetsError = action.payload;
      });
  },
});

export const {
  coreSettingsChanged,
  setSessionId,
  addUserDataset,
  removeUserDataset,
  addDrResultDataset,
  removeDrResultDataset,
} = coreSettingsSlice.actions;

const coreSettingsReducer = coreSettingsSlice.reducer;

export { coreSettingsReducer };
