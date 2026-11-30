import { PlotHelp } from "../plot-help";
import React, { useState, useMemo, useCallback, useRef } from "react";
import {
  Spacer,
  ButtonGroup,
  Toggle,
} from "@oliasoft-open-source/react-ui-library";
import { FaChartBar, FaTable, FaSortAmountUpAlt, FaSortAmountDownAlt } from "react-icons/fa";
import styles from "../../pages/genesignature/gene-signature-page.module.scss";
import { connect } from "react-redux";
import { useEffect } from "react";
import * as echarts from "echarts/core";
//import GraphChart from 'echarts/charts';
import { LineChart, ScatterChart } from "echarts/charts";
import EnrichmentTable from "../enrichment-table-new";
import { EnrichmentPanel } from "../local-enrichment";
import { runCalculation, runGeneSignatureMultiSelection, normalizeGeneSignatureFormula } from "../../store/results";
import { coreSettingsChanged } from "../../store/settings/core-settings";
import { CoreSettingsTypes } from "../side-bar/settings/enums";
import { ROUTES } from "../../common/routes";

import {
  GridComponent,
  TooltipComponent,
  TitleComponent,
  DataZoomSliderComponent,
  DataZoomComponent,
  DatasetComponent,
  ToolboxComponent,
  MarkLineComponent,
} from "echarts/components";
import {
  CanvasRenderer,
  // SVGRenderer,
} from "echarts/renderers";
import { isBroad, useNonspecific } from "../../utils/nonspecific";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { createGeneTooltipFormatter, buildGeneScoreTooltip } from "../../utils/geneFunctionUtils";
import { formulaSymbolSet, toggleGeneInFormula } from "../../utils/geneFormula";
import { buildTopBottomGeneLists, splitGenesByScore } from "../../utils/geneListUtils";
import { trimmedMeanSd } from "../../utils/robustStats";
import { isDrugDataset } from "../../utils/perturbationKind";
import { mergeLabelValues, scaleFactorOf, scaledAverage } from "../../utils/datasetJoin";
import { withErrorBoundary } from "../error-boundary";
import { Toolbar, ToolbarButton, ChartLegend, EmptyState, Notice, PillTabs as Tabs } from "../ui";
import { rgba, stableUnit } from "../../utils/chartStyle";
import { formatQ } from "../../utils/integrated";
import { SIGNIFICANCE_NOTE, multiSignificance, significanceAt, significanceTitle, RANDOM_Z_KEY, Q_KEY } from "../../utils/signatureSignificance";
import { useChartTheme, haloLabel, exportToolbox } from "../../utils/chartTheme";

const isDevEnv = process.env.NODE_ENV !== "production";

// Dataset of the last automatic single-dataset run. This lives outside the
// component on purpose: the result view is unmounted while a calculation runs
// and mounted again when the result arrives, so a ref would be reset each time
// and every finished run would immediately start the same calculation again.
let lastAutoRunDatasetId = null;
// Development-only logging (the result objects are large).
const debugLog = (...args) => {
  if (isDevEnv) {
    // eslint-disable-next-line no-console
    console["log"](...args);
  }
};

// Enrichment gene lists. Top/Bottom N are always derived from the score
// column of the rows, never from the order the table is displayed in.
const TABLE_LIST_OPTIONS = {
  geneKey: "Gene",
  scoreKey: "Z-Score",
  allPositive: null,
  allNegative: null,
  topLabel: (n) => `Top ${n} Increasing`,
  bottomLabel: (n) => `Bottom ${n} Decreasing`,
};
const SIMILAR_LIST_OPTIONS = {
  geneKey: "Gene",
  scoreKey: "Similarity",
  allPositive: "All Positively Correlated",
  allNegative: "All Negatively Correlated",
  topLabel: (n) => `Top ${n} Similar`,
  bottomLabel: (n) => `Bottom ${n} Anti-correlated`,
};
const MULTI_LIST_OPTIONS = {
  geneKey: "gene",
  scoreKey: "average",
  allPositive: "All Increasing",
  allNegative: "All Decreasing",
  topLabel: (n) => `Top ${n} Increasing`,
  bottomLabel: (n) => `Bottom ${n} Decreasing`,
};
const MULTI_SIMILAR_LIST_OPTIONS = {
  ...SIMILAR_LIST_OPTIONS,
  scoreKey: "average",
};

// Gene lists of the single-dataset Table tab.
const buildSignatureTableLists = (rows) => {
  const up = [];
  const down = [];
  (rows || []).forEach((row) => {
    if (!row?.Gene) return;
    if (row.Effect === "UP") up.push(row.Gene);
    else if (row.Effect === "DOWN") down.push(row.Gene);
  });
  return {
    "All UP": up.join(),
    "All DOWN": down.join(),
    ...buildTopBottomGeneLists(rows, TABLE_LIST_OPTIONS),
  };
};

// Tooltip of the signature scatter. Point data: [zScore, jitterY, gene, score, highlighted]
const formatScore = (value) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(3) : undefined;

const createSignatureTooltipFormatter = (p) => createGeneTooltipFormatter({
  parseData: (params) => ({
    geneSymbol: params?.data?.[2],
    zScore: params?.data?.[0],
    originalScore: params?.data?.[3],
    isHighlighted: params?.data?.[4] === true,
    effect: params?.data?.[5],
  }),
  renderTooltip: (geneSymbol, geneInfo, parsed, state) => {
    const z = parsed.zScore;
    const effect =
      parsed.effect === "UP"
        ? { label: "Increases Signature", color: rgba(p.upRgb) }
        : parsed.effect === "DOWN"
          ? { label: "Decreases Signature", color: rgba(p.downRgb) }
          : { label: "No Significant Effect", color: p.muted };
    return buildGeneScoreTooltip({
      geneSymbol,
      geneInfo,
      state,
      highlighted: parsed.isHighlighted,
      rows: [
        { label: "Effect", value: effect.label, color: effect.color, bold: true },
        { label: "Standardised score", value: formatScore(z) },
        { label: "Signature Score", value: formatScore(parsed.originalScore) },
      ],
    });
  },
});

// One formatter per palette: it keeps a cache of gene descriptions
const tooltipFormatters = new Map();
const signatureTooltipFormatterFor = (p) => {
  if (!tooltipFormatters.has(p)) tooltipFormatters.set(p, createSignatureTooltipFormatter(p));
  return tooltipFormatters.get(p);
};

echarts.use([
  TitleComponent,
  DataZoomSliderComponent,
  TooltipComponent,
  GridComponent,
  ScatterChart,
  // the invisible "Score distribution" series is a line
  LineChart,
  CanvasRenderer,
  DataZoomComponent,
  DatasetComponent,
  ToolboxComponent,
  // the dashed guides at the limits of a strong effect
  MarkLineComponent,
]);

const helps = {
  Gene: "Perturbation",
  Effect: "UP / DOWN when the score differs from random gene sets of the same size at q < 0.05 (without significance: standardised score beyond ±2)",
  Score: "Signature score: mean z of the added genes minus the subtracted ones (a perturbed signature gene is left out of its own score)",
  "Z-Score": "Standardised score: the score relative to all perturbations of this screen, (score - 20 % trimmed mean) / robust SD (SD of the middle 60 %, rescaled to the SD of normally distributed scores); used to place the points of the chart",
};

const helps2 = {
  Gene: "Genes that show similar profile to the current gene signature",
  Similarity:
    "Pearson correlation score between current gene signature and other genes in the data (only abs(r) > 0.1)",
  Included: "Whether gene is currently included in the gene signature",
};


const GeneSignature = ({ coreSettings, genesignatureSettings, geneSignatureCache, multiDatasetRunning, data, similarData, multiDatasetData, similarLoading, dispatch, coreSettingsChanged }) => {
  const chart = useChartTheme();
  // Broad-effect perturbations / genes of the selected dataset(s), computed per
  // dataset (utils/nonspecific); loaded only while the filter is on.
  const selectedSignatureDatasets = (genesignatureSettings?.selectedDatasets || [])
    .map((d) => (d && typeof d === "object" ? d.id : d))
    .filter(Boolean);
  const broad = useNonspecific(
    selectedSignatureDatasets.length ? selectedSignatureDatasets : [coreSettings?.cellLine?.id],
    !!genesignatureSettings?.filter
  );
  const blacklistData = broad;
  const blacklistLoading = broad.loading;
  // Use sessionStorage to persist selectedView across data updates and component remounts
  const getInitialSelectedView = () => {
    const saved = sessionStorage.getItem('geneSignatureSelectedView');
    return saved !== null ? parseInt(saved, 10) : 0;
  };
  
  const [selectedView, setSelectedView] = useState(getInitialSelectedView);
  const [signatureDirty, setSignatureDirty] = useState(false);
  const lastMultiAutoRunKeyRef = useRef(null);
  
  // Save selectedView to sessionStorage whenever it changes
  React.useEffect(() => {
    sessionStorage.setItem('geneSignatureSelectedView', selectedView.toString());
  }, [selectedView]);
  const [options, setOptions] = useState({});
  const [pointData, setPointData] = useState([]);
  const [pointDistribution, setPointDistribution] = useState([]);
  const [keyedData, setkeyedData] = useState([{}]);
  const [keyedData2, setkeyedData2] = useState([{}]);
  const [keyedDataMulti, setkeyedDataMulti] = useState([]); // Multi-dataset table data
  const [keyedDataMultiSimilar, setkeyedDataMultiSimilar] = useState([]); // New state for multi-dataset similar genes
  const prevMultiDataLengthRef = useRef(0); // Track previous data length to detect new calculations
  const prevMultiSimilarDataLengthRef = useRef(0); // Track previous similar data length
  // Upper-cased symbols of the signature (see utils/geneFormula for the
  // operator / hyphenated-symbol rules shared by all components).
  const signatureGeneSet = useMemo(
    () => formulaSymbolSet(coreSettings.signatureFormula || ""),
    [coreSettings.signatureFormula]
  );
  const isInSignature = useCallback(
    (gene) => signatureGeneSet.has(String(gene || "").split("_")[0].toUpperCase()),
    [signatureGeneSet]
  );
  const toggleGeneInSignature = useCallback(
    (gene) => {
      if (!gene) return;
      const newFormula = toggleGeneInFormula(coreSettings.signatureFormula || "", gene);
      // `coreSettingsChanged` is already bound to dispatch by mapDispatchToProps.
      coreSettingsChanged({
        settingName: CoreSettingsTypes.SIGNATURE_FORMULA,
        newValue: newFormula,
      });
      setSignatureDirty(true);
    },
    [coreSettings.signatureFormula, coreSettingsChanged]
  );
  
  const [selectedTab, setSelectedTab] = useState({
    label: "Gene-set enrichment",
    value: "gsea",
  });
  const [genelists, setGeneLists] = useState([]);
  
  // Enrichment tabs for table views
  const [enrichmentTabTable, setEnrichmentTabTable] = useState({
    label: "Gene-set enrichment",
    value: "gsea",
  });
  const [enrichmentTabSimilar, setEnrichmentTabSimilar] = useState({
    label: "Gene-set enrichment",
    value: "gsea",
  });
  const [enrichmentTabMulti, setEnrichmentTabMulti] = useState({
    label: "Gene-set enrichment",
    value: "gsea",
  });
  const [enrichmentTabMultiSimilar, setEnrichmentTabMultiSimilar] = useState({
    label: "Gene-set enrichment",
    value: "gsea",
  });

  const selectedDatasets = genesignatureSettings?.selectedDatasets || [];
  const normalizedSelectedDatasets = useMemo(() => {
    const raw = selectedDatasets || [];
    return raw
      .map((ds) => {
        if (typeof ds === "object" && ds !== null) return ds.id || ds.value || String(ds);
        return String(ds);
      })
      .filter(Boolean);
  }, [selectedDatasets]);
  const hasMultiDatasetSelection = normalizedSelectedDatasets.length > 1;
  // Rows are perturbations: "Drug" when every dataset shown is a drug screen
  const datasetListForKind = coreSettings?.datasetList;
  const rowNoun = useMemo(() => {
    const ids = hasMultiDatasetSelection
      ? normalizedSelectedDatasets
      : [normalizedSelectedDatasets[0] || coreSettings?.cellLine?.id].filter(Boolean);
    const objects = ids.map(
      (id) => (datasetListForKind || []).find((d) => d?.id === id) || (coreSettings?.cellLine?.id === id ? coreSettings.cellLine : null)
    );
    const allDrugs = objects.length > 0 && objects.every((d) => d && isDrugDataset(d));
    return allDrugs ? "Drug" : "Perturbation";
  }, [hasMultiDatasetSelection, normalizedSelectedDatasets, datasetListForKind, coreSettings?.cellLine]);
  
  // Gene lists for enrichment in table views
  const [genelistsTable, setGeneListsTable] = useState([]);
  const [genelistsSimilar, setGeneListsSimilar] = useState([]);
  const [genelistsMulti, setGeneListsMulti] = useState([]);
  const [genelistsMultiSimilar, setGeneListsMultiSimilar] = useState([]);
  
  // Callback functions to update gene lists when table data changes (sorted/filtered)
  const handleTableDataChange = useCallback((rows) => {
    // Filtered to nothing: the enrichment panel must not keep the old lists
    if (!rows || rows.length === 0) {
      setGeneListsTable({});
      return;
    }
    setGeneListsTable(buildSignatureTableLists(rows));
  }, []);

  const handleSimilarDataChange = useCallback((rows) => {
    // Filtered to nothing: the enrichment panel must not keep the old lists
    if (!rows || rows.length === 0) {
      setGeneListsSimilar({});
      return;
    }
    setGeneListsSimilar(buildTopBottomGeneLists(rows, SIMILAR_LIST_OPTIONS));
  }, []);

  const handleMultiDataChange = useCallback((rows) => {
    // Filtered to nothing: the enrichment panel must not keep the old lists
    if (!rows || rows.length === 0) {
      setGeneListsMulti({});
      return;
    }
    setGeneListsMulti(buildTopBottomGeneLists(rows, MULTI_LIST_OPTIONS));
  }, []);

  const handleMultiSimilarDataChange = useCallback((rows) => {
    // Filtered to nothing: the enrichment panel must not keep the old lists
    if (!rows || rows.length === 0) {
      setGeneListsMultiSimilar({});
      return;
    }
    setGeneListsMultiSimilar(buildTopBottomGeneLists(rows, MULTI_SIMILAR_LIST_OPTIONS));
  }, []);

  // Multi-dataset local settings
  const [showRanks, setShowRanks] = useState(false);
  
  // Persist filters for multi-dataset tables across tab/toggle changes
  const [multiDatasetFilters, setMultiDatasetFilters] = useState([]);
  const [multiSimilarFilters, setMultiSimilarFilters] = useState([]);
  const [rankOrder, setRankOrder] = useState('desc');
  const [minDatasetsAtLeast, setMinDatasetsAtLeast] = useState(1);
  const minDatasetsTouchedRef = useRef(false);

  // Default: selected datasets - 1 (min 1). Keep user selection if they've changed it.
  useEffect(() => {
    if (!hasMultiDatasetSelection) return;
    const n = normalizedSelectedDatasets.length;
    if (n < 2) return;

    const recommended = Math.max(1, n - 1);
    setMinDatasetsAtLeast((prev) => {
      if (!minDatasetsTouchedRef.current) return recommended;
      return Math.max(1, Math.min(n, prev));
    });
  }, [hasMultiDatasetSelection, normalizedSelectedDatasets.length]);

  const minDatasetOptions = useMemo(() => {
    const n = normalizedSelectedDatasets.length;
    if (!hasMultiDatasetSelection || n < 2) return [1];
    return Array.from({ length: n }, (_, i) => i + 1);
  }, [hasMultiDatasetSelection, normalizedSelectedDatasets.length]);

  const singleDatasetTabs = useMemo(() => [
    {
      icon: <FaChartBar />,
      key: 0,
      label: "Chart",
    },
    {
      icon: <FaTable />,
      key: 1,
      label: "Table",
    },
    {
      icon: <FaTable />,
      key: 2,
      label: "Similar Genes",
    },
  ], []);

  const multiDatasetTabs = useMemo(() => [
    {
      icon: <FaTable />,
      key: 3,
      label: "Multi-Dataset",
    },
    {
      icon: <FaTable />,
      key: 4,
      label: "Multi-Dataset Similar Genes",
    },
  ], []);

  const availableTabs = hasMultiDatasetSelection ? multiDatasetTabs : singleDatasetTabs;

  const formulaKey = useMemo(
    () => normalizeGeneSignatureFormula(coreSettings.signatureFormula || ""),
    [coreSettings.signatureFormula]
  );

  const cacheForFormula = useMemo(() => {
    if (!formulaKey) return {};
    return geneSignatureCache?.[formulaKey] || {};
  }, [geneSignatureCache, formulaKey]);

  const multiDatasetStatus = useMemo(() => {
    const missing = [];
    const errored = [];
    const available = [];

    normalizedSelectedDatasets.forEach((ds) => {
      const cached = cacheForFormula?.[ds];
      if (!cached) missing.push(ds);
      else if (cached?._error) errored.push(ds);
      else available.push(ds);
    });

    return { missing, errored, available };
  }, [normalizedSelectedDatasets, cacheForFormula]);

  // Genes of the formula the API did not find (`ignored_genes`), per dataset
  const signatureWarnings = useMemo(() => {
    const lines = [];
    if (!hasMultiDatasetSelection) {
      if (Array.isArray(data?.ignored_genes) && data.ignored_genes.length) {
        lines.push(`Not measured in this dataset and left out of the score: ${data.ignored_genes.join(", ")}.`);
      }
      return lines;
    }
    normalizedSelectedDatasets.forEach((ds) => {
      const ignored = cacheForFormula?.[ds]?.ignored_genes;
      if (Array.isArray(ignored) && ignored.length) {
        lines.push(`${ds}: ${ignored.join(", ")} not measured, left out of the score.`);
      }
    });
    return lines;
  }, [hasMultiDatasetSelection, data, normalizedSelectedDatasets, cacheForFormula]);

  const multiDatasetDataFromCache = useMemo(() => {
    if (!hasMultiDatasetSelection) return null;

    const datasets = normalizedSelectedDatasets;
    // `scales`: each dataset's z scale (API `zScale`); not a dataset either
    const payload = { datasets, scales: {} };

    datasets.forEach((datasetId) => {
      const cached = cacheForFormula?.[datasetId];
      if (!cached || cached?._error) return;

      const genes = Array.isArray(cached?.genes) ? cached.genes : [];
      const scores = Array.isArray(cached?.results) ? cached.results : [];
      if (!genes.length || genes.length !== scores.length) return;

      // Rows joined on the current symbol without guide suffix (utils/datasetJoin):
      // ATF4 and ATF4_2, C7orf26 and INTS15 are one row; guides of one gene are averaged.
      const merged = mergeLabelValues(genes.map((gene, i) => [gene, scores[i]]), cached.renamed);
      payload[datasetId] = merged.values;
      payload.scales[datasetId] = scaleFactorOf(cached.zScale);
    });
    // { datasetId: { perturbation: z } }, the shape of the multi-dataset result of the API.
    // Not a dataset: the tables read the dataset ids from `datasets` only.
    const significance = multiSignificance(datasets, cacheForFormula);
    payload.significance = {};
    Object.entries(significance).forEach(([datasetId, map]) => {
      payload.significance[datasetId] = mergeLabelValues(
        Object.entries(map),
        cacheForFormula?.[datasetId]?.renamed
      ).values;
    });

    return payload;
  }, [hasMultiDatasetSelection, normalizedSelectedDatasets, cacheForFormula]);

  const multiDatasetSimilarFromCache = useMemo(() => {
    if (!hasMultiDatasetSelection) return null;

    const datasets = normalizedSelectedDatasets;
    const correlations = {};
    const renamed = {};

    datasets.forEach((datasetId) => {
      const cached = cacheForFormula?.[datasetId];
      if (!cached || cached?._error) return;
      if (cached?.correlations && typeof cached.correlations === "object") {
        correlations[datasetId] = cached.correlations;
        renamed[datasetId] = cached.renamed;
      }
    });

    return { datasets, correlations, renamed };
  }, [hasMultiDatasetSelection, normalizedSelectedDatasets, cacheForFormula]);

  const multiResultDatasets = useMemo(
    () => (hasMultiDatasetSelection ? multiDatasetStatus.available : []),
    [hasMultiDatasetSelection, multiDatasetStatus.available]
  );

  const multiSimilarResultDatasets = multiResultDatasets;
  const multiMissingDatasets = useMemo(
    () => (hasMultiDatasetSelection ? multiDatasetStatus.missing : []),
    [hasMultiDatasetSelection, multiDatasetStatus.missing]
  );
  const multiErroredDatasets = useMemo(
    () => (hasMultiDatasetSelection ? multiDatasetStatus.errored : []),
    [hasMultiDatasetSelection, multiDatasetStatus.errored]
  );

  useEffect(() => {
    const allowedKeys = availableTabs.map((t) => t.key);
    if (!allowedKeys.includes(selectedView)) {
      const fallbackKey = allowedKeys[0] ?? 0;
      setSelectedView(fallbackKey);
      sessionStorage.setItem('geneSignatureSelectedView', fallbackKey.toString());
    }
  }, [availableTabs, selectedView]);

  useEffect(() => {
    if (!hasMultiDatasetSelection) {
      setkeyedDataMulti([]);
      setkeyedDataMultiSimilar([]);
    }
  }, [hasMultiDatasetSelection]);

  useEffect(() => {
    setSignatureDirty(false);
  }, [data?.results, data?.correlations]);

  // Auto-run calculation when a signature exists and a single dataset is selected
  useEffect(() => {
    const signature = coreSettings.signatureFormula || "";
    if (!signature.trim()) return;
    if (hasMultiDatasetSelection) return;

    const datasetId = coreSettings.cellLine?.id || "";
    if (!datasetId) return;

    // Only auto-run when dataset changes, not when signature text changes
    if (lastAutoRunDatasetId === datasetId) return;

    // The view is only shown once a result exists, so the first time it appears
    // that result already belongs to the current dataset: remember the dataset
    // and do not calculate it a second time.
    const isFirstAppearance = lastAutoRunDatasetId === null;
    lastAutoRunDatasetId = datasetId;
    if (isFirstAppearance) return;

    dispatch(runCalculation(ROUTES.GENESIGNATURE));
  }, [coreSettings.cellLine?.id, hasMultiDatasetSelection, coreSettings.signatureFormula, dispatch]);

  // Auto-run multi-dataset calculation (debounced) to fetch only missing datasets from cache.
  useEffect(() => {
    if (!hasMultiDatasetSelection) return;

    const signature = (coreSettings.signatureFormula || "").trim();
    if (!signature) return;

    // Only auto-fetch when we already have cached results for this signature,
    // so adding datasets doesn't re-run everything unless requested.
    if (Object.keys(cacheForFormula || {}).length === 0) return;
    if (multiDatasetRunning) return;
    if (!multiMissingDatasets.length) return;

    const selectionKey = normalizedSelectedDatasets.join(",");
    const runKey = `${formulaKey}|${selectionKey}|${multiMissingDatasets.join(",")}`;
    if (lastMultiAutoRunKeyRef.current === runKey) return;

    const timeout = setTimeout(() => {
      lastMultiAutoRunKeyRef.current = runKey;
      dispatch(runGeneSignatureMultiSelection());
    }, 600);

    return () => clearTimeout(timeout);
  }, [
    hasMultiDatasetSelection,
    coreSettings.signatureFormula,
    formulaKey,
    normalizedSelectedDatasets,
    cacheForFormula,
    multiMissingDatasets,
    multiDatasetRunning,
    dispatch,
  ]);

  const hasSignificance = Array.isArray(data?.significance?.z);
  const columns = useMemo(
    () => [
      {
        accessorKey: "Gene", //normal accessorKey
        header: rowNoun,
        size: 75,
        filterVariant: "autocomplete",
        minSize: 50, //min size enforced during resizing
        maxSize: 150,
        muiFilterTextFieldProps: {
          placeholder: rowNoun === "Drug" ? "Drug" : "Symbol",
          size: "small",
        },
      },
      {
        accessorKey: "Effect",
        header: "Effect",
        size: 50,
        maxSize: 50,
        filterVariant: "select",
        muiFilterTextFieldProps: {
          placeholder: "Select",
          size: "small",
        },
      },

      {
        accessorKey: "Score",
        header: "Score",
        size: 50,
        filterVariant: "range-slider",
        muiFilterSliderProps: {
          size: "small",
          color: "primary",
          step: 0.01,
        },
        enableResizing: true,
      },
      {
        accessorKey: "Z-Score",
        header: "Standardised score",
        size: 50,
        filterVariant: "range-slider",
        muiFilterSliderProps: {
          size: "small",
          color: "primary",
          step: 0.01,
        },
        enableResizing: true,
      },
      // z of the score against random gene sets of the same size, and its q-value
      ...(hasSignificance
        ? [
            {
              accessorKey: "z vs random sets",
              header: "z vs random sets",
              size: 60,
              filterVariant: "range-slider",
              muiFilterSliderProps: {
                size: "small",
                color: "primary",
                step: 0.01,
              },
              enableResizing: true,
            },
            {
              accessorKey: "q",
              header: "q",
              size: 50,
              enableColumnFilter: false,
              Cell: ({ cell }) => formatQ(cell.getValue()),
            },
          ]
        : []),
    ],
    [hasSignificance, rowNoun]
  );

  const columns2 = useMemo(
    () => [
      {
        accessorKey: "Gene", //normal accessorKey
        header: "Gene",
        size: 75,
        filterVariant: "autocomplete",
        minSize: 50, //min size enforced during resizing
        maxSize: 150,
        muiFilterTextFieldProps: {
          placeholder: "Symbol",
          size: "small",
        },
      },

      {
        accessorKey: "Similarity",
        header: "Similarity",
        size: 50,
        filterVariant: "range-slider",
        muiFilterSliderProps: {
          size: "small",
          color: "primary",
          step: 0.01,
        },
        enableResizing: true,
      },
      {
        accessorKey: "Included",
        header: "Included",
        size: 50,
        maxSize: 50,
        filterVariant: "select",
        muiFilterTextFieldProps: {
          placeholder: "Select",
          size: "small",
        },
        Cell: ({ row }) => {
          const gene = (row?.original?.Gene || "").split("_")[0];
          const isIncluded = isInSignature(gene);
          return (
            <button
              type="button"
              className={isIncluded ? styles.removeButton : styles.addButton}
              onClick={() => toggleGeneInSignature(gene)}
            >
              {isIncluded ? 'Remove' : 'Add'}
            </button>
          );
        },
      },
    ],
    [isInSignature, toggleGeneInSignature]
  );

  const columnsMulti = useMemo(() => {
    if (!hasMultiDatasetSelection) return [];
    const datasetsForColumns = normalizedSelectedDatasets;
    if (!datasetsForColumns || datasetsForColumns.length === 0) return [];
    
    debugLog('GeneSignature - Creating columns with showRanks:', showRanks);
    
    const columns = [];
    
    // Gene column wrapped in parent column for consistency
    columns.push({
      id: "gene_group", // Required when using non-string header
      header: "", // Empty header for parent column
      columns: [{
        accessorKey: "gene",
        header: rowNoun,
        size: 120,
        enableColumnActions: false, // Disable three dots menu
        filterVariant: "autocomplete",
        muiFilterTextFieldProps: {
          placeholder: "Symbol",
          size: "small",
        },
      }],
    });
    
    // Group dataset columns under "Score" or "Rank" header
    const datasetColumns = datasetsForColumns.map(dataset => {
      const datasetName = dataset === 'K562gwps' ? 'K562' : 
                         dataset === 'HCT116gwps' ? 'HCT116' : 
                         dataset === 'HEK293gwps' ? 'HEK293' : dataset;
      
      return {
        accessorKey: showRanks ? `${dataset}_display` : dataset,
        header: datasetName,
        size: showRanks ? 70 : 50, // Reduced width
        enableColumnActions: false, // Disable three dots menu
        filterVariant: showRanks ? "text" : "range-slider",
        muiFilterSliderProps: showRanks
          ? undefined
          : {
              size: "small",
              color: "primary",
              step: 0.01,
            },
        muiFilterTextFieldProps: showRanks ? { placeholder: "Rank", size: "small" } : undefined,
        Cell: ({ cell, row }) => {
          const value = cell.getValue();
          const text = showRanks ? (value || '') : (typeof value === 'number' ? value.toFixed(3) : (value || ''));
          const title = significanceTitle(row?.original?.[`${dataset}_z_random`]);
          return title && text !== '' ? <span title={title}>{text}</span> : text;
        },
      };
    });
    
    // Add grouped header for dataset columns
    columns.push({
      header: showRanks ? "Rank (Score)" : "Score",
      columns: datasetColumns,   
      // Don't disable filters on the grouped header - filters should only appear on child columns
      // The grouped header itself doesn't need filter properties
    });
    
    // Group Average and Datasets columns under one header
    columns.push({
      id: "summary_group", // Required when using non-string header
      header: "", // Empty header for parent column
      columns: [
        {
          accessorKey: showRanks ? "average_rank" : "average",
          header: showRanks ? "Avg Rank" : "Average (scaled)",
          size: 80,
          enableColumnActions: false, // Disable three dots menu
          filterVariant: "range-slider",
          muiFilterSliderProps: {
            size: "small",
            color: "primary",
            step: showRanks ? 0.1 : 0.01,
          },
          Cell: ({ cell }) => {
            const value = cell.getValue();
            if (showRanks) {
              return typeof value === 'number' ? value.toFixed(1) : '';
            } else {
              return typeof value === 'number' ? value.toFixed(3) : '';
            }
          },
        },
        {
          accessorKey: "dataset_count",
          header: "Datasets",
          size: 60,
          enableColumnActions: false, // Disable three dots menu
          enableColumnFilter: false,
        },
      ],
    });
    
    return columns;
  }, [hasMultiDatasetSelection, normalizedSelectedDatasets, showRanks, rowNoun]);

  const columnsMultiSimilar = useMemo(() => {
    if (!hasMultiDatasetSelection) return [];
    const ds = normalizedSelectedDatasets || [];
    if (!ds.length) return [];

    const cols = [];

    // Gene column wrapped in parent column for consistency
    cols.push({
      id: "gene_group_similar", // Required when using non-string header
      header: "", // Empty header for parent column
      columns: [{
        accessorKey: "Gene",
        header: "Gene",
        size: 120,
        enableColumnActions: false, // Disable three dots menu
        filterVariant: "autocomplete",
        muiFilterTextFieldProps: { placeholder: "Symbol", size: "small" },
      }],
    });

    // Group dataset columns under "Similarity (r coefficient)" header
    const similarityColumns = ds.map(dataset => {
      const datasetName =
        dataset === 'K562gwps' ? 'K562' :
        dataset === 'HCT116gwps' ? 'HCT116' :
        dataset === 'HEK293gwps' ? 'HEK293' : dataset;

      return {
        accessorKey: showRanks ? `${dataset}_display` : dataset,
        header: showRanks ? `${datasetName} Rank` : datasetName,
        size: showRanks ? 70 : 50, // Reduced width
        enableColumnActions: false, // Disable three dots menu
        filterVariant: showRanks ? "text" : "range-slider",
        muiFilterTextFieldProps: showRanks ? { placeholder: "Rank", size: "small" } : undefined,
        muiFilterSliderProps: showRanks ? undefined : { size: "small", color: "primary", step: 0.01 },
        Cell: ({ cell }) => {
          const v = cell.getValue();
          if (showRanks) return v || '';
          return typeof v === 'number' ? v.toFixed(3) : (v ?? '');
        },
      };
    });

    // Add grouped header for similarity columns
    cols.push({
      header: showRanks ? "Rank (Similarity)" : "Similarity (r coefficient)",
      columns: similarityColumns,
      // Don't disable filters on the grouped header - filters should only appear on child columns
      // The grouped header itself doesn't need filter properties
    });

    // Group Average and Datasets columns under one header
    cols.push({
      id: "summary_group_similar", // Required when using non-string header
      header: "", // Empty header for parent column
      columns: [
        {
          accessorKey: showRanks ? "average_rank" : "average",
          header: showRanks ? "Avg Rank" : "Avg Similarity",
          size: 80,
          enableColumnActions: false, // Disable three dots menu
          sortingFn: 'basic',
          filterVariant: showRanks ? "text" : "range-slider",
          muiFilterSliderProps: showRanks ? undefined : { size: "small", color: "primary", step: 0.01 },
          Cell: ({ cell }) => {
            const v = cell.getValue();
            return typeof v === 'number' ? (showRanks ? v.toFixed(1) : v.toFixed(3)) : '';
          },
        },
        {
          accessorKey: "Datasets",
          header: "Datasets",
          size: 60,
          enableColumnActions: false, // Disable three dots menu
          enableColumnFilter: false,
        },
      ],
    });

    // Included column wrapped in parent column for consistency
    cols.push({
      id: "included_group", // Required when using non-string header
      header: "", // Empty header for parent column
      columns: [{
        accessorKey: "Included",
        header: "Included",
        size: 70,
        maxSize: 70,
        enableColumnActions: false, // Disable three dots menu
        filterVariant: "select",
        muiFilterTextFieldProps: { placeholder: "Select", size: "small" },
        Cell: ({ row }) => {
          const gene = (row?.original?.Gene || "").split("_")[0];
          const isIncluded = isInSignature(gene);
          return (
            <button
              type="button"
              className={isIncluded ? styles.removeButton : styles.addButton}
              onClick={() => toggleGeneInSignature(gene)}
            >
              {isIncluded ? 'Remove' : 'Add'}
            </button>
          );
        },
      }],
    });

    return cols;
  }, [data?.datasets, similarData?.datasets, hasMultiDatasetSelection, normalizedSelectedDatasets, showRanks, isInSignature, toggleGeneInSignature]);

  function roundToThree(num) {
    return +(Math.round(num + "e+3") + "e-3");
  }

  // Handle tab selection
  const handleTabSelection = (key) => {
    // Save to sessionStorage immediately before any async operations
    sessionStorage.setItem('geneSignatureSelectedView', key.toString());
    setSelectedView(key);
  };

  // Function to process multi-dataset data on frontend
  const processMultiDatasetData = useCallback((data, minDatasets = 1, blacklistData = null, genesignatureSettings = null) => {
    debugLog('GeneSignature - processMultiDatasetData called with:', {
      showRanks,
      rankOrder,
      datasets: data?.datasets,
      hasBlacklistData: !!blacklistData,
      filterSettings: genesignatureSettings
    });
    
    if (!data || !data.datasets) return [];

    const datasets = data.datasets;
    
    // First, aggregate data from all datasets into comparison format
    const aggregatedData = {};
    
    datasets.forEach(datasetId => {
      const datasetData = data[datasetId];
      if (!datasetData) return;
      
      // Aggregate the scores
      Object.entries(datasetData).forEach(([gene, score]) => {
        if (!aggregatedData[gene]) {
          aggregatedData[gene] = {};
        }
        aggregatedData[gene][datasetId] = score;
      });
    });

    // Filter genes by minimum dataset count and calculate averages/ranks
    const filteredData = {};
    Object.entries(aggregatedData).forEach(([gene, values]) => {
      // Check which datasets have valid data for this gene
      const validValues = datasets
        .map(dataset => values[dataset])
        .filter(val => val !== undefined && val !== null && typeof val === 'number' && !isNaN(val));
      
      if (validValues.length >= minDatasets) {
        // Average of the scores, each divided by its dataset's z scale first
        // (datasets spread differently; utils/datasetJoin)
        const scaledMean = scaledAverage(values, data.scales);
        const average = scaledMean === null ? null : Math.round(scaledMean * 1000) / 1000;
        
        // Hide broad-effect perturbations when the filter is on
        const shouldInclude = !(genesignatureSettings?.filter && isBroad(gene, blacklistData?.perturbations));

        if (shouldInclude) {
          // Create row with all dataset columns
          const rowData = {};
          datasets.forEach(dataset => {
            rowData[dataset] = values[dataset]; // This might be undefined for some datasets
          });
          rowData.average = average;
          rowData.dataset_count = validValues.length;
          
          filteredData[gene] = rowData;
        }
      }
    });

    // Calculate ranks for each dataset
    const datasetRanks = {};
    datasets.forEach(dataset => {
      // Get all genes with valid scores for this dataset
      const datasetScores = [];
      Object.entries(filteredData).forEach(([gene, data]) => {
        if (data[dataset] !== undefined && data[dataset] !== null) {
          datasetScores.push([gene, data[dataset]]);
        }
      });
      
      // Sort by score (desc for gene signature - higher is better)
      datasetScores.sort((a, b) => {
        if (rankOrder === 'desc') {
          return b[1] - a[1]; // Higher scores get better (lower) ranks
        } else {
          return a[1] - b[1]; // Lower scores get better (lower) ranks
        }
      });
      
      // Assign ranks
      const ranks = {};
      datasetScores.forEach(([gene, score], index) => {
        ranks[gene] = index + 1;
      });
      
      datasetRanks[dataset] = ranks;
    });

    // Calculate average ranks for each gene
    Object.keys(filteredData).forEach(gene => {
      const ranks = datasets
        .map(dataset => datasetRanks[dataset]?.[gene])
        .filter(rank => typeof rank === 'number');
      
      if (ranks.length > 0) {
        filteredData[gene].average_rank = Math.round((ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length) * 10) / 10;
      }
    });

    // Create final table data similar to multidataset-comparison
    const processedData = Object.entries(filteredData).map(([gene, values]) => {
      const row = { gene };
      
      // Add dataset columns
      datasets.forEach(dataset => {
        if (showRanks) {
          const rank = datasetRanks[dataset]?.[gene];
          const score = values[dataset];
          if (rank !== undefined && score !== undefined) {
            row[`${dataset}_display`] = `${rank} (${typeof score === 'number' ? score.toFixed(3) : score})`;
          } else {
            row[`${dataset}_display`] = '';
          }
        } else {
          row[dataset] = values[dataset];
        }
      });
      
      // z of the score against random gene sets, per dataset (tooltip of the dataset cells)
      datasets.forEach(dataset => {
        const z = data.significance?.[dataset]?.[gene];
        if (typeof z === 'number') row[`${dataset}_z_random`] = z;
      });

      // Add aggregate columns
      if (values.average !== undefined) {
        row.average = values.average;
      }
      if (showRanks && values.average_rank !== undefined) {
        row.average_rank = values.average_rank;
      }
      row.dataset_count = values.dataset_count;
      
      return row;
    });

    debugLog('GeneSignature - Processed data sample:', processedData.slice(0, 2));

    // Sort by average rank or score
    processedData.sort((a, b) => {
      if (showRanks && a.average_rank !== undefined && b.average_rank !== undefined) {
        return a.average_rank - b.average_rank; // Lower rank is better
      } else {
        // Sort by average score
        const aScore = a.average || 0;
        const bScore = b.average || 0;
        if (rankOrder === 'desc') {
          return bScore - aScore; // Higher scores first
        } else {
          return aScore - bScore; // Lower scores first
        }
      }
    });

    return processedData;
  }, [showRanks, rankOrder]);

  // Function to process multi-dataset similar genes from backend correlations
  const processMultiDatasetSimilarGenes = useCallback((data, blacklistData = null, genesignatureSettings = null) => {
    
    if (!data || !data.correlations) {

      return [];
    }

    const datasets = data.datasets || [];
    // Per-dataset correlations keyed by the current symbol without guide suffix
    const correlations = {};
    Object.entries(data.correlations || {}).forEach(([dataset, map]) => {
      correlations[dataset] = mergeLabelValues(Object.entries(map || {}), data.renamed?.[dataset]).values;
    });
    const signatureGenes = formulaSymbolSet(coreSettings.signatureFormula || "");

    // Get all unique genes that have correlations in any dataset
    const allGenesWithCorrelations = new Set();
    datasets.forEach(dataset => {
      if (correlations[dataset]) {
        Object.keys(correlations[dataset]).forEach(gene => {
          allGenesWithCorrelations.add(gene);
        });
      }
    });

    debugLog('GeneSignature - Found genes with correlations:', {
      totalGenes: allGenesWithCorrelations.size,
      datasets: datasets,
      sampleGenes: Array.from(allGenesWithCorrelations).slice(0, 5)
    });

    // Process each gene with correlations
    const similarGenesData = Array.from(allGenesWithCorrelations)
      .map((gene) => {
        // Create row with individual dataset correlations
        const rowData = { Gene: gene };
        
        // Add individual dataset correlations
        let totalCorrelation = 0;
        let datasetCount = 0;
        
        datasets.forEach(dataset => {
          if (correlations[dataset] && correlations[dataset][gene] !== undefined) {
            const correlation = correlations[dataset][gene];
            rowData[dataset] = correlation;
            totalCorrelation += correlation;
            datasetCount++;
          } else {
            rowData[dataset] = null; // No correlation data for this gene in this dataset
          }
        });
        
        const avgCorrelation = datasetCount > 0 ? totalCorrelation / datasetCount : 0;
        
        // Skip genes that have no correlation data in any dataset
        if (datasetCount === 0) {
          debugLog(`Skipping gene ${gene} - no correlation data in any dataset`);
          return null;
        }
        
        // These are measured genes: hide those that most perturbations move
        const shouldInclude = !(genesignatureSettings?.filter && isBroad(gene, blacklistData?.genes));

        if (shouldInclude) {
          // Add summary columns
          rowData.Similarity = avgCorrelation; // This is now the averaged correlation
          rowData.average = avgCorrelation;
          rowData.Datasets = datasetCount;
          rowData.Included = signatureGenes.has(gene.split("_")[0].toUpperCase()) ? "YES" : "";
          
          return rowData;
        }
        return null;
      })
      .filter(item => item !== null);

    // Calculate ranks for each dataset if showRanks is true
    if (showRanks) {
      // Calculate ranks for each dataset
      const datasetRanks = {};
      datasets.forEach(dataset => {
        // Get all genes with valid correlations for this dataset
        const datasetCorrelations = [];
        similarGenesData.forEach(gene => {
          if (gene[dataset] !== undefined && gene[dataset] !== null) {
            datasetCorrelations.push([gene.Gene, gene[dataset]]);
          }
        });
        
        // Sort by correlation (desc for similarity - higher is better)
        datasetCorrelations.sort((a, b) => {
          if (rankOrder === 'desc') {
            return b[1] - a[1]; // Higher correlations get better (lower) ranks
          } else {
            return a[1] - b[1]; // Lower correlations get better (lower) ranks
          }
        });
        
        // Assign ranks
        const ranks = {};
        datasetCorrelations.forEach(([gene, correlation], index) => {
          ranks[gene] = index + 1;
        });
        
        datasetRanks[dataset] = ranks;
      });

      // Add rank display and calculate average ranks
      similarGenesData.forEach(gene => {
        // Add rank display for each dataset
        datasets.forEach(dataset => {
          const rank = datasetRanks[dataset]?.[gene.Gene];
          const correlation = gene[dataset];
          if (rank !== undefined && correlation !== undefined) {
            gene[`${dataset}_display`] = `${rank} (${typeof correlation === 'number' ? correlation.toFixed(3) : correlation})`;
          } else {
            gene[`${dataset}_display`] = '';
          }
        });

        // Calculate average rank
        const ranks = datasets
          .map(dataset => datasetRanks[dataset]?.[gene.Gene])
          .filter(rank => typeof rank === 'number');
        
        if (ranks.length > 0) {
          gene.average_rank = Math.round((ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length) * 10) / 10;
        }
      });
    }

    // Sort by average rank or correlation
    similarGenesData.sort((a, b) => {
      if (showRanks && a.average_rank !== undefined && b.average_rank !== undefined) {
        return a.average_rank - b.average_rank; // Lower rank is better
      } else {
        // Sort by correlation
       const av = (typeof a.average === 'number') ? a.average : Number.NEGATIVE_INFINITY;
  const bv = (typeof b.average === 'number') ? b.average : Number.NEGATIVE_INFINITY;
  return rankOrder === 'desc' ? (bv - av) : (av - bv); // score sort
      }
    });

    debugLog('GeneSignature - Processed similar genes:', {
      totalGenes: allGenesWithCorrelations.size,
      filteredGenes: similarGenesData.length,
      sampleGenes: similarGenesData.slice(0, 3),
      showRanks,
      rankOrder,
      genesWithNoData: similarGenesData.filter(g => g.Datasets === 0).map(g => g.Gene)
    });

    return similarGenesData;
  }, [coreSettings.signatureFormula, showRanks, rankOrder]);

  // Multi-dataset mode: build cross-dataset tables from cached per-dataset results.
  useEffect(() => {
    if (!hasMultiDatasetSelection) {
      // Reset refs when switching away from multi-dataset mode
      prevMultiDataLengthRef.current = 0;
      prevMultiSimilarDataLengthRef.current = 0;
      return;
    }

    if (!coreSettings.signatureFormula || coreSettings.signatureFormula.trim().length < 1) {
      setkeyedDataMulti([]);
      setkeyedDataMultiSimilar([]);
      setGeneListsMulti({});
      setGeneListsMultiSimilar({});
      // Reset refs when clearing data
      prevMultiDataLengthRef.current = 0;
      prevMultiSimilarDataLengthRef.current = 0;
      return;
    }

    const multiTableInfo = processMultiDatasetData(
      multiDatasetDataFromCache || { datasets: normalizedSelectedDatasets },
      minDatasetsAtLeast,
      blacklistData,
      genesignatureSettings
    );
    // Track whether multi-dataset results just became available (0 -> >0 rows)
    const isNewData =
      prevMultiDataLengthRef.current === 0 &&
      Array.isArray(multiTableInfo) &&
      multiTableInfo.length > 0;
    prevMultiDataLengthRef.current = Array.isArray(multiTableInfo)
      ? multiTableInfo.length
      : 0;
    
    setkeyedDataMulti(multiTableInfo);

    if (Array.isArray(multiTableInfo) && multiTableInfo.length > 0) {
      setGeneListsMulti(buildTopBottomGeneLists(multiTableInfo, MULTI_LIST_OPTIONS));
    } else {
      setGeneListsMulti({});
    }

    const multiSimilarInfo = processMultiDatasetSimilarGenes(
      multiDatasetSimilarFromCache || { datasets: normalizedSelectedDatasets, correlations: {} },
      blacklistData,
      genesignatureSettings
    );
    // Track whether multi-similar results just became available (0 -> >0 rows)
    const isNewSimilarData =
      prevMultiSimilarDataLengthRef.current === 0 &&
      Array.isArray(multiSimilarInfo) &&
      multiSimilarInfo.length > 0;
    prevMultiSimilarDataLengthRef.current = Array.isArray(multiSimilarInfo)
      ? multiSimilarInfo.length
      : 0;
    
    const filteredMultiSimilarInfo = Array.isArray(multiSimilarInfo)
      ? multiSimilarInfo.filter((row) => (row?.Datasets || 0) >= minDatasetsAtLeast)
      : [];

    setkeyedDataMultiSimilar(filteredMultiSimilarInfo);

    if (Array.isArray(filteredMultiSimilarInfo) && filteredMultiSimilarInfo.length > 0) {
      setGeneListsMultiSimilar(
        buildTopBottomGeneLists(filteredMultiSimilarInfo, MULTI_SIMILAR_LIST_OPTIONS)
      );
    } else {
      setGeneListsMultiSimilar({});
    }
  }, [
    hasMultiDatasetSelection,
    coreSettings.signatureFormula,
    normalizedSelectedDatasets,
    multiDatasetDataFromCache,
    multiDatasetSimilarFromCache,
    genesignatureSettings,
    blacklistData,
    processMultiDatasetData,
    processMultiDatasetSimilarGenes,
    minDatasetsAtLeast,
    multiDatasetRunning,
    multiResultDatasets.length,
  ]);

  //For tabs under the table
  const tabOptions = [
    {
      label: "Gene-set enrichment",
      value: "gsea",
    },
    /*    {
      label: 'HeatMap',
      value: 'heatmap',
    },
    {
      label: 'Network',
      value: 'network',
    }*/
  ];

  //debugLog("Start of the page")

  //Function to find nearest index

  function findNearestIndex(arr, distY, target) {
    let left = 0;
    let right = arr.length - 1;

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      if (arr[mid] === target) {
        return getRandomArbitrary(
          -1 * distY[mid] * 10 - 5,
          distY[mid] * 10 + 5
        );
      } else if (arr[mid] > target) {
        right = mid - 1;
      } else {
        left = mid + 1;
      }
    }

    if (right < 0) {
      right = 0;
    }

    if (left >= arr.length) {
      left = arr.length - 1;
    }

    const nearest = target - arr[right] < arr[left] - target ? right : left;

    if (target > 5)
      //debugLog(target, nearest, distY[nearest])
      //we have the nearest index
      //return a random Y in the range
      return getRandomArbitrary(
        -1 * distY[nearest] * 10 - 5,
        distY[nearest] * 10 + 5
      );
  }

  function getRandomArbitrary(min, max) {
    return Math.random() * (max - min) + min;
  }


  useEffect(() => {
    // Restore selectedView from sessionStorage if it was set (preserve tab selection across data updates)
    const savedView = sessionStorage.getItem('geneSignatureSelectedView');
    if (savedView !== null) {
      const savedViewNum = parseInt(savedView, 10);
      if (savedViewNum !== selectedView && savedViewNum >= 0 && savedViewNum <= 4) {
        debugLog('GeneSignature - Restoring selectedView from sessionStorage:', savedViewNum);
        setSelectedView(savedViewNum);
      }
    }
    
    debugLog('GeneSignature - Data processing useEffect triggered:', {
      hasData: !!data,
      hasResults: !!(data?.results),
      resultsLength: data?.results?.length || 0,
      hasCorrelations: !!(data?.correlations),
      correlationsKeys: data?.correlations ? Object.keys(data.correlations).length : 0,
      hasMultiDatasetData: !!multiDatasetData,
      multiDatasetDatasets: multiDatasetData?.datasets?.length || 0,
      signatureFormula: coreSettings.signatureFormula,
      hasBlacklistData: !!blacklistData,
      blacklistLoading,
      // Add similar data debugging
      hasSimilarData: !!similarData,
      similarDataKeys: similarData ? Object.keys(similarData) : [],
      similarDataCorrelations: similarData?.correlations ? Object.keys(similarData.correlations) : [],
      similarDataDatasets: similarData?.datasets,
      currentSelectedView: selectedView,
      savedViewFromStorage: savedView
    });
    
    // Don't return early if blacklist is loading - process data anyway
    if (!data) {
      debugLog('GeneSignature - No data, returning early');
      return;
    }
    
    // Symbols of the signature (upper-cased; see utils/geneFormula)
    const signatureSymbols = formulaSymbolSet(coreSettings.signatureFormula || "");
    // Genes to label in the chart: the signature itself + the user's list
    const highlightSet = new Set(signatureSymbols);
    String(genesignatureSettings?.genesTolabel || "")
      .split(/[,\s;]+/)
      .filter(Boolean)
      .forEach((gene) => highlightSet.add(gene.toUpperCase()));
    const isHighlighted = (label) => {
      const upper = String(label ?? "").toUpperCase();
      return highlightSet.has(upper) || highlightSet.has(upper.split("_")[0]);
    };

    // Process chart data if we have results (from main data prop)
    // Now data is not overwritten by multi-dataset, so we can use it directly
    if (
      data.results &&
      data.results.length > 0 &&
      data.genes &&
      data.genes.length > 0
    ) {
      debugLog('GeneSignature - Processing chart data:', {
        resultsLength: data.results.length,
        genesLength: data.genes.length
      });
   
      //const chart = echarts.init(chartRef.current);
      let xValues = data.results;
      const labels = data.genes;
      let similarGenes = data.correlations || {};

      let tableInfo = [];
      let similarGenesTableInfo = [];

      Object.keys(similarGenes).forEach((gene) =>
        similarGenesTableInfo.push({
          Gene: gene,
          Similarity: similarGenes[gene],
          Included: signatureSymbols.has(gene.split("_")[0].toUpperCase()) ? "YES" : "",
        })
      );
      const sortedSimilarGenes = similarGenesTableInfo.sort(
        (geneA, geneB) => geneB["Similarity"] - geneA["Similarity"]
      );
      setkeyedData2(sortedSimilarGenes);
      
      // Gene lists for Similar Genes tab enrichment
      setGeneListsSimilar(
        buildTopBottomGeneLists(sortedSimilarGenes, SIMILAR_LIST_OPTIONS)
      );

      const pointData = [];

      var results = trimmedMeanSd(xValues, 0.2);
      // Guard against degenerate distributions (single value / zero variance),
      // which would turn every z-score into NaN.
      if (!Number.isFinite(results.mean)) results.mean = 0;
      if (!Number.isFinite(results.std) || results.std === 0) results.std = 1;
      // Calculate the Z-scores for each data point
      const zScores = xValues.map((value) =>
        Number.isFinite(value) ? (value - results.mean) / results.std : NaN
      );
      // UP / DOWN: q < 0.05 against random gene sets of the same size (the
      // API's significance); without it the standardised score beyond ±2.
      const effectAt = (i) => {
        const sig = significanceAt(data.significance, i);
        if (Object.keys(sig).length) {
          const z = sig[RANDOM_Z_KEY];
          const q = sig[Q_KEY];
          if (typeof q === "number" && q < 0.05 && typeof z === "number" && z !== 0) return z > 0 ? "UP" : "DOWN";
          return "NO CHANGE";
        }
        return zScores[i] > 2 ? "UP" : zScores[i] < -2 ? "DOWN" : "NO CHANGE";
      };

      //debugLog("highlightList", highlightList,coreSettings )

      // Determine the range of the data (loop: no argument-count limit, NaN-safe)
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      for (const value of zScores) {
        if (!Number.isFinite(value)) continue;
        if (value < min) min = value;
        if (value > max) max = value;
      }
      if (!Number.isFinite(min) || !Number.isFinite(max)) {
        min = 0;
        max = 0;
      }

      // Initialize bins
      let bins = [];
      let binSize = 0.05;
      const binCount = Math.floor((max - min) / binSize) + 1;
      for (let b = 0; b < binCount; b++) {
        const start = min + b * binSize;
        bins.push({ binStart: start, binEnd: start + binSize, count: 0 });
      }
      const binIndexOf = (value) =>
        Number.isFinite(value)
          ? Math.min(bins.length - 1, Math.max(0, Math.floor((value - min) / binSize)))
          : 0;

      // Iterate through data and increment the count of the corresponding bin
      for (let value of zScores) {
        if (!Number.isFinite(value)) continue;
        bins[binIndexOf(value)].count++;
      }

      //Calculate rolling average for distribution graph
      const pointDistribution = [];
      for (let i = 2; i <= bins.length - 3; i += 1) {
        pointDistribution.push([
          bins[i].binEnd,
          (bins[i - 2].count +
            bins[i - 1].count +
            bins[i].count +
            bins[i + 1].count +
            bins[i + 2].count) /
            5,
        ]);
      }
      setPointDistribution(pointDistribution);
      //debugLog("pointDistribution", pointDistribution)

      //findNearestIndex(distX,distY, xValues[i])
      for (let i = 0; i < xValues.length; i++) {
        // Broad-effect perturbations are hidden when the filter is on
        if (genesignatureSettings.filter && isBroad(labels[i], blacklistData?.perturbations)) continue;

        // Every perturbation goes into the table (and therefore into its
        // export and the derived gene lists).
        const effect = effectAt(i);
        tableInfo.push({
          Gene: labels[i],
          Effect: effect,
          Score: xValues[i],
          "Z-Score": roundToThree(zScores[i]),
          ...significanceAt(data.significance, i),
        });

        // Only the scatter is thinned: non-significant points are sampled so
        // the chart stays responsive. Highlighted genes are always drawn.
        const highlighted = isHighlighted(labels[i]);
        if (!Number.isFinite(zScores[i])) continue;
        if (zScores[i] < 1.5 && zScores[i] > -1.5 && !highlighted && effect === "NO CHANGE") {
          // 4 in 10 are kept, chosen by the perturbation's name: the same
          // points every time, whatever else changes on the page
          if (stableUnit(labels[i]) < 0.6) continue;
        }

        let binLoc = bins[binIndexOf(zScores[i])]?.count || 0;
        let histY = (stableUnit(labels[i], 1) * 2 - 1) * binLoc;
        pointData.push([
          zScores[i],
          histY,
          labels[i],
          xValues[i],
          highlighted,
          effect,
        ]);
      }

      tableInfo.sort((geneA, geneB) => geneB["Z-Score"] - geneA["Z-Score"]);

      // Gene lists for the Chart tab enrichment (derived from the z-scores)
      const upreg = tableInfo.filter((g) => g.Effect === "UP").map((g) => g.Gene);
      const dowreg = tableInfo.filter((g) => g.Effect === "DOWN").map((g) => g.Gene);
      const { positive: topGenes, negative: bottomGenes } = splitGenesByScore(
        tableInfo,
        { geneKey: "Gene", scoreKey: "Z-Score" }
      );

      const temp = {};
      temp["Increases Gene Signature"] = upreg.join();
      temp["Decreasing Gene Signature"] = dowreg.join();
      temp["Top 20 Increasing"] = topGenes.slice(0, 20).join();
      temp["Top 50 Increasing"] = topGenes.slice(0, 50).join();
      temp["Top 100 Increasing"] = topGenes.slice(0, 100).join();
      temp["Top 20 Decreasing"] = bottomGenes.slice(0, 20).join();
      temp["Top 50 Decreasing"] = bottomGenes.slice(0, 50).join();
      temp["Top 100 Decreasing"] = bottomGenes.slice(0, 100).join();

      debugLog('GeneSignature - Setting table and point data:', {
        tableInfoLength: tableInfo.length,
        pointDataLength: pointData.length,
      });

      setGeneLists(temp);
      setkeyedData(tableInfo);

      // Gene lists for Table tab enrichment
      setGeneListsTable(buildSignatureTableLists(tableInfo));

      pointData.sort((a, b) => b[0] - a[0]);
      debugLog("GeneSignature - Final pointData:", pointData.slice(0, 5));
      setPointData(pointData);
    } else {
      // Log when chart data is not available
      debugLog('GeneSignature - Chart data not available');
    }
    }, [data, multiDatasetData, coreSettings.signatureFormula, genesignatureSettings, blacklistData, blacklistLoading, showRanks, rankOrder, processMultiDatasetData, hasMultiDatasetSelection]);

  useEffect(() => {
    if (hasMultiDatasetSelection) return;
    if ((selectedView === 3 || selectedView === 4) && multiDatasetData?.datasets?.length > 0) {
      if (selectedView === 3) {
        const multiTableInfo = processMultiDatasetData(multiDatasetData, 1, blacklistData, genesignatureSettings);
        setkeyedDataMulti(multiTableInfo);
        
        // Update gene lists for Multi-Dataset tab
        setGeneListsMulti(buildTopBottomGeneLists(multiTableInfo, MULTI_LIST_OPTIONS));
      }
      if (selectedView === 4) {
        const source = (similarData && similarData.correlations) ? similarData : multiDatasetData;
        const multiSimilarInfo = processMultiDatasetSimilarGenes(source, blacklistData, genesignatureSettings);
        setkeyedDataMultiSimilar(multiSimilarInfo);
        
        // Update gene lists for Multi-Dataset Similar Genes tab
        setGeneListsMultiSimilar(
          buildTopBottomGeneLists(multiSimilarInfo, MULTI_SIMILAR_LIST_OPTIONS)
        );
      }
    }
  }, [showRanks, rankOrder, multiDatasetData, similarData, selectedView,
    processMultiDatasetData, processMultiDatasetSimilarGenes,
    blacklistData, genesignatureSettings, hasMultiDatasetSelection]);

  debugLog('GeneSignature - pointData state:', pointData);
  useEffect(() => {
    debugLog('GeneSignature - Chart options useEffect triggered:', {
      hasData: !!data,
      pointDataLength: pointData?.length || 0,
      pointDistributionLength: pointDistribution?.length || 0,
    });
    
    // Allow chart to render if we have pointData, even if current data doesn't have results
    // This handles the case where multi-dataset overwrote the data but we have preserved chart data
    if (!pointData || pointData.length === 0) {
      debugLog('GeneSignature - No pointData for chart options, returning early');
      return;
    }

    const p = chart.p;
    // pointData is sorted by score, highest first
    const labelled = new Set([
      ...pointData.filter((point) => point[0] > 2).slice(0, 5).map((point) => point[2]),
      ...pointData.filter((point) => point[0] < -2).slice(-5).map((point) => point[2]),
    ]);
    // order of the labelled points along the axis, to stagger their labels
    const labelRank = new Map();
    pointData
      .filter((point) => point[4] === true || labelled.has(point[2]))
      .forEach((point, rank) => labelRank.set(point[2], rank));
    setOptions({
      tooltip: {
        extraCssText: "width:auto; white-space:normal; max-width: 400px; z-index: 9999; padding: 12px; line-height: 1.5; border-radius: 6px; box-shadow: 0 6px 20px rgba(0,0,0,0.18);",
        confine: true,
        // Shared formatter: cached gene info, escaped HTML, and it never
        // stays on "Loading..." when Harmonizome has no entry for a gene.
        formatter: signatureTooltipFormatterFor(p),
      },
      xAxis: [
        {
          type: "value",
          axisLabel: { fontSize: 13 },
          name: "Standardised signature score",
          nameTextStyle: { fontSize: 14 },
          nameGap: 34,
          nameLocation: "middle",
          splitLine: { show: true, lineStyle: { color: p.grid } },
        },
      ],
      grid: [
        {
          left: 28,
          right: 28,
          top: 36,
          bottom: 56,
        },
      ],
      yAxis: {
        show: false,
      },
      // zoom with the mouse wheel; the export buttons are the only toolbox
      dataZoom: [{ type: "inside", xAxisIndex: [0] }],
      toolbox: exportToolbox(p, "genesetr-gene-signature"),

      series: [
        {
          name: "Score distribution",
          type: "line",
          roam: true,
          symbol: "none",
          lineStyle: {
            width: 0,
          },
          xAxisIndex: 0, // use the second x-axis for this series
          //yAxisIndex: 0, // use the second y-axis for this series
          data: pointDistribution.map(function (x) {
            return [x[0], x[1]];
          }),
        },
        {
          roam: true,
          data: pointData,
          itemStyle: {
            color: function (params) {
              if (params.data[2].startsWith("non-targeting"))
                return rgba(p.controlRgb, 0.6);
              else if (params.data[4] === true) {
                return rgba(p.highlightRgb, 0.8);
              } else if (params.data[0] > 2) {
                return rgba(p.upRgb, 0.8);
              } else if (params.data[0] < -2) {
                return rgba(p.downRgb, 0.8);
              } else {
                // the grey cloud: stronger in the dark theme, where it was hard to see
                return rgba(p.otherRgb, Math.min(0.85, (Math.abs(params.data[0]) + 0.1) * 0.15 + (p.mode === "dark" ? 0.32 : 0.2)));
              }
            },
          },
          // Quiet guides at z = 2 and z = -2, the limits of a clear effect
          markLine: {
            silent: true,
            symbol: "none",
            animation: false,
            label: { show: false },
            lineStyle: { color: p.axis, type: "dashed", width: 1 },
            data: [{ xAxis: 2 }, { xAxis: -2 }],
          },
          label: {
            ...haloLabel(p),
            show: true,
            position: "top",
            fontSize: 12,
            // highlighted perturbations and the five strongest on each side
            formatter: function (params) {
              return params.data[4] === true || labelled.has(params.data[2]) ? params.data[2] : "";
            },
          },
          // neighbouring labels are staggered over three heights; a label
          // that still collides is hidden (the tooltip has every name)
          labelLayout: (params) => {
            const point = pointData[params.dataIndex];
            const rank = point ? labelRank.get(point[2]) : undefined;
            return { dy: rank === undefined ? 0 : -(rank % 3) * 13, hideOverlap: true };
          },
          symbolSize: function (params) {
            if (params[2].startsWith("non-targeting")) return 6;
            else if (params[0] > 2 || params[0] < -2) return 10;
            else return Math.round(Math.abs(params[0]) * 2.5 + 3);
          },
          type: "scatter",
          // Paint all points in one frame. Progressive painting spreads ~10,000
          // points over several frames, and a frame that runs after the chart
          // was removed (ticking a second dataset swaps it for the table)
          // throws inside zrender.
          progressive: 0,
        },
      ],
    });
  }, [pointData, pointDistribution, chart.p]);



  return (
    <>
    
     
      <Toolbar>
        <ButtonGroup
          items={availableTabs}
          onSelected={handleTabSelection}
          value={selectedView}
        />
        <PlotHelp kind="signature" />
      </Toolbar>
      {signatureDirty && (
        <Notice kind="warning" style={{ marginTop: 10, marginBottom: 0 }}>
          <span className={styles.dirtyRow}>
            Gene signature changed. Re-run analysis to update results.
            <ToolbarButton
              size="sm"
              variant="primary"
              onClick={() => {
                setSignatureDirty(false);
                dispatch(runCalculation(ROUTES.GENESIGNATURE));
              }}
            >
              Re-run analysis
            </ToolbarButton>
          </span>
        </Notice>
      )}
      {signatureWarnings.length > 0 && (
        <Notice kind="warning" style={{ marginTop: 10, marginBottom: 0 }} data-testid="signature-warnings">
          {signatureWarnings.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </Notice>
      )}
      {!hasMultiDatasetSelection && Array.isArray(data?.results) && data.results.length === 0 && (
        <EmptyState
          title="No perturbation could be scored"
          hint="None of the signature genes was measured in this dataset. Check the gene symbols or pick another dataset."
        />
      )}
      {blacklistLoading && (
        <Notice kind="info" style={{ marginTop: 10, marginBottom: 0 }}>
          Loading the broad-effect perturbations of the selected datasets…
        </Notice>
      )}
      <Spacer height={5} />
      {keyedData && selectedView === 1 && !hasMultiDatasetSelection && (
        <>
          {hasSignificance && (
            <p className={styles.viewNote} data-testid="signature-significance-note">
              {SIGNIFICANCE_NOTE(data.significance.genesUsed)}
            </p>
          )}
          <div className={styles.tableArea}>
            <EnrichmentTable data={keyedData} columns={columns} onSortedDataChange={handleTableDataChange} />
          </div>
          <Spacer height={10} />
          {genelistsTable && Object.keys(genelistsTable).length > 0 && (
            <>
              <Tabs
                name="tabs-table"
                value={enrichmentTabTable}
                options={tabOptions}
                onChange={(evt) => {
                  const { value, label } = evt.target;
                  setEnrichmentTabTable({ value, label });
                }}
              />

              {enrichmentTabTable.value === "gsea" ? (
                <EnrichmentPanel genesets={genelistsTable} />
              ) : (
                <span className={styles.viewNote}>Will be available soon.</span>
              )}
            </>
          )}
        </>
      )}

      {keyedData2 && selectedView === 2 && !hasMultiDatasetSelection && (
        <>
          <div className={styles.tableArea}>
            <EnrichmentTable data={keyedData2} columns={columns2} onSortedDataChange={handleSimilarDataChange} />
          </div>
          <Spacer height={10} />
          {genelistsSimilar && Object.keys(genelistsSimilar).length > 0 && (
            <>
              <Tabs
                name="tabs-similar"
                value={enrichmentTabSimilar}
                options={tabOptions}
                onChange={(evt) => {
                  const { value, label } = evt.target;
                  setEnrichmentTabSimilar({ value, label });
                }}
              />

              {enrichmentTabSimilar.value === "gsea" ? (
                <EnrichmentPanel genesets={genelistsSimilar} />
              ) : (
                <span className={styles.viewNote}>Will be available soon.</span>
              )}
            </>
          )}
        </>
      )}

      {selectedView === 3 && hasMultiDatasetSelection && (
        <>
                    <p className={styles.viewNote}>
            Gene signature analysis across whole-genome datasets. Rankings show relative positions within each dataset.
            {genesignatureSettings?.filter && ' Blacklisted sgRNAs are filtered based on sidebar settings.'}
          </p>

          {/* Controls for ranks and ordering */}
          <div className={styles.controls}>
            <label className={styles.control}>
              <span>Rank based average</span>
              <Toggle
                checked={showRanks}
                onChange={(e) => {
                  setShowRanks(e.target.checked);
                }}
              />
            </label>
            {showRanks && (
              <span className={styles.control}>
                <span>Rank order</span>
                <ToolbarButton
                  size="sm"
                  onClick={() => setRankOrder(rankOrder === 'asc' ? 'desc' : 'asc')}
                  title={rankOrder === 'asc' ? 'Click to change to: High → Low (1st = highest)' : 'Click to change to: Low → High (1st = lowest)'}
                >
                  {rankOrder === 'asc' ? (
                    <>
                      <FaSortAmountUpAlt aria-hidden="true" />
                      <span>Low → High</span>
                    </>
                  ) : (
                    <>
                      <FaSortAmountDownAlt aria-hidden="true" />
                      <span>High → Low</span>
                    </>
                  )}
                </ToolbarButton>
              </span>
            )}
            <label className={styles.control}>
              <span>Show genes in at least</span>
              <select
                className={styles.select}
                value={minDatasetsAtLeast}
                onChange={(e) => {
                  minDatasetsTouchedRef.current = true;
                  const next = Number(e.target.value);
                  setMinDatasetsAtLeast(Number.isFinite(next) ? next : 1);
                }}
              >
                {minDatasetOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>datasets</span>
            </label>
          </div>

          {(hasMultiDatasetSelection && (multiMissingDatasets.length > 0 || multiErroredDatasets.length > 0 || multiResultDatasets.length < 2)) && (
            <Notice kind={multiErroredDatasets.length > 0 ? "warning" : "info"}>
              {multiResultDatasets.length < 2 && (
                <div>
                  Computed {multiResultDatasets.length}/{normalizedSelectedDatasets.length} datasets for this signature.
                </div>
              )}
              {multiMissingDatasets.length > 0 && (
                <div>
                  Missing datasets: {multiMissingDatasets.join(", ")}{Object.keys(cacheForFormula || {}).length > 0 ? " (will auto-calculate shortly)" : " (press Score signature to run)"}.
                </div>
              )}
              {multiErroredDatasets.length > 0 && (
                <div>
                  No data available for:{" "}
                  {multiErroredDatasets
                    .map((ds) => (cacheForFormula?.[ds]?.message ? `${ds} (${cacheForFormula[ds].message})` : ds))
                    .join("; ")}.
                </div>
              )}
              {multiDatasetRunning && (
                <div>
                  Updating...
                </div>
              )}
            </Notice>
          )}

          {Array.isArray(keyedDataMulti) && keyedDataMulti.length > 0 && keyedDataMulti[0]?.gene && (
            <>
              {Object.keys(multiDatasetDataFromCache?.significance || {}).length > 0 && (
                <p className={styles.viewNote} data-testid="signature-significance-note-multi">
                  {SIGNIFICANCE_NOTE()} Hover a score for the z in that dataset.
                </p>
              )}
              <div className={styles.tableArea}>
                <EnrichmentTable 
                  data={keyedDataMulti} 
                  columns={columnsMulti} 
                  onSortedDataChange={handleMultiDataChange}
                  initialColumnFilters={multiDatasetFilters}
                  onColumnFiltersChange={setMultiDatasetFilters}
                />
              </div>
              <Spacer height={10} />
              {genelistsMulti && Object.keys(genelistsMulti).length > 0 && (
                <>
                  <Tabs
                    name="tabs-multi"
                    value={enrichmentTabMulti}
                    options={tabOptions}
                    onChange={(evt) => {
                      const { value, label } = evt.target;
                      setEnrichmentTabMulti({ value, label });
                    }}
                  />

                  {enrichmentTabMulti.value === "gsea" ? (
                    <EnrichmentPanel genesets={genelistsMulti} />
                  ) : (
                    <span className={styles.viewNote}>Will be available soon.</span>
                  )}
                </>
              )}
            </>
          )}

          {(!Array.isArray(keyedDataMulti) || keyedDataMulti.length === 0 || !keyedDataMulti[0]?.gene) && !multiDatasetRunning && (
            <EmptyState
              title={
                Object.keys(cacheForFormula || {}).length === 0
                  ? 'Press "Score signature" to score the signature in the selected datasets.'
                  : "No multi-dataset rows match the current filters/settings."
              }
            />
          )}
        </>
      )}

      {selectedView === 4 && hasMultiDatasetSelection && (
        <>
          <p className={styles.viewNote}>
            Genes that correlate with your signature across multiple whole-genome datasets.
            {genesignatureSettings?.filter && ' Blacklisted sgRNAs are filtered based on sidebar settings.'}
          </p>

          {/* Controls for ranks and ordering */}
          <div className={styles.controls}>
            <label className={styles.control}>
              <span>Rank based average</span>
              <Toggle
                checked={showRanks}
                onChange={(e) => {
                  setShowRanks(e.target.checked);
                }}
              />
            </label>
            {showRanks && (
              <span className={styles.control}>
                <span>Rank order</span>
                <ToolbarButton
                  size="sm"
                  onClick={() => setRankOrder(rankOrder === 'asc' ? 'desc' : 'asc')}
                  title={rankOrder === 'asc' ? 'Click to change to: High → Low (1st = highest)' : 'Click to change to: Low → High (1st = lowest)'}
                >
                  {rankOrder === 'asc' ? (
                    <>
                      <FaSortAmountUpAlt aria-hidden="true" />
                      <span>Low → High</span>
                    </>
                  ) : (
                    <>
                      <FaSortAmountDownAlt aria-hidden="true" />
                      <span>High → Low</span>
                    </>
                  )}
                </ToolbarButton>
              </span>
            )}
            <label className={styles.control}>
              <span>Show genes in at least</span>
              <select
                className={styles.select}
                value={minDatasetsAtLeast}
                onChange={(e) => {
                  minDatasetsTouchedRef.current = true;
                  const next = Number(e.target.value);
                  setMinDatasetsAtLeast(Number.isFinite(next) ? next : 1);
                }}
              >
                {minDatasetOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>datasets</span>
            </label>
          </div>

          {(hasMultiDatasetSelection && (multiMissingDatasets.length > 0 || multiErroredDatasets.length > 0 || multiSimilarResultDatasets.length < 2)) && (
            <Notice kind={multiErroredDatasets.length > 0 ? "warning" : "info"}>
              {multiSimilarResultDatasets.length < 2 && (
                <div>
                  Computed {multiSimilarResultDatasets.length}/{normalizedSelectedDatasets.length} datasets for this signature.
                </div>
              )}
              {multiMissingDatasets.length > 0 && (
                <div>
                  Missing datasets: {multiMissingDatasets.join(", ")}{Object.keys(cacheForFormula || {}).length > 0 ? " (will auto-calculate shortly)" : " (press Score signature to run)"}.
                </div>
              )}
              {multiErroredDatasets.length > 0 && (
                <div>
                  No data available for:{" "}
                  {multiErroredDatasets
                    .map((ds) => (cacheForFormula?.[ds]?.message ? `${ds} (${cacheForFormula[ds].message})` : ds))
                    .join("; ")}.
                </div>
              )}
              {multiDatasetRunning && (
                <div>
                  Updating...
                </div>
              )}
            </Notice>
          )}

          {Array.isArray(keyedDataMultiSimilar) && keyedDataMultiSimilar.length > 0 && (
            <>
              <div className={styles.tableArea}>
                <EnrichmentTable 
                  data={keyedDataMultiSimilar} 
                  columns={columnsMultiSimilar} 
                  onSortedDataChange={handleMultiSimilarDataChange}
                  initialColumnFilters={multiSimilarFilters}
                  onColumnFiltersChange={setMultiSimilarFilters}
                />
              </div>
              <Spacer height={10} />
              {genelistsMultiSimilar && Object.keys(genelistsMultiSimilar).length > 0 && (
                <>
                  <Tabs
                    name="tabs-multi-similar"
                    value={enrichmentTabMultiSimilar}
                    options={tabOptions}
                    onChange={(evt) => {
                      const { value, label } = evt.target;
                      setEnrichmentTabMultiSimilar({ value, label });
                    }}
                  />

                  {enrichmentTabMultiSimilar.value === "gsea" ? (
                    <EnrichmentPanel genesets={genelistsMultiSimilar} />
                  ) : (
                    <span className={styles.viewNote}>Will be available soon.</span>
                  )}
                </>
              )}
            </>
          )}
          
          {(!Array.isArray(keyedDataMultiSimilar) || keyedDataMultiSimilar.length === 0) && !multiDatasetRunning && Object.keys(cacheForFormula || {}).length > 0 && (
            <EmptyState title="No similar genes found after filtering" hint="Try adjusting your gene signature or filter settings." />
          )}

          {(!Array.isArray(keyedDataMultiSimilar) || keyedDataMultiSimilar.length === 0) && !multiDatasetRunning && Object.keys(cacheForFormula || {}).length === 0 && (
            <EmptyState title='Press "Score signature" to score the signature in the selected datasets.' />
          )}
        </>
      )}

      {selectedView === 0 && !hasMultiDatasetSelection && (
        <>
          <ChartLegend
            label="Signature score legend"
            items={[
              { label: "Standardised score above 2", color: rgba(chart.p.upRgb, 0.8) },
              { label: "Standardised score below -2", color: rgba(chart.p.downRgb, 0.8) },
              { label: "Highlighted perturbation", color: rgba(chart.p.highlightRgb, 0.8) },
              { label: "Non-targeting control", color: rgba(chart.p.controlRgb, 0.8) },
              { label: "Other perturbations", color: rgba(chart.p.otherRgb, 0.6) },
            ]}
            note="Each point is one perturbation; larger points have stronger scores"
          />
          <div className={styles.chartArea}>
            <ReactEChartsCore
              echarts={echarts}
              theme={chart.theme}
              option={options}
              style={{ height: "100%", width: "100%" }}
              notMerge={false}
              // A lazy (next-frame) update can land after the chart was removed
              // (ticking a second dataset swaps it for the multi-dataset table)
              // and makes zrender paint a disposed canvas.
              lazyUpdate={false}
            />
          </div>
        </>
      )}
      <Spacer height={5} />

      {genelists && selectedView === 0 && !hasMultiDatasetSelection && (
        <>
          <Tabs
            name="tabs"
            value={selectedTab}
            options={tabOptions}
            onChange={(evt) => {
              const { value, label } = evt.target;
              setSelectedTab({ value, label });
            }}
          />

          {selectedTab.value === "gsea" ? (
            <EnrichmentPanel genesets={genelists} />
          ) : (
            <span className={styles.viewNote}>Will be available soon.</span>
          )}
        </>
      )}
    </>
  );
};

const mapStateToProps = ({ settings, calcResults }) => ({
  coreSettings: settings?.core ?? {},
  genesignatureSettings: settings?.genesignature ?? {},
  geneSignatureCache: calcResults?.geneSignatureCache ?? {},
  multiDatasetRunning: calcResults?.genesignatureMultiDataset?.running ?? false,
});

const mapDispatchToProps = (dispatch) => ({
  dispatch,
  coreSettingsChanged: (payload) => dispatch(coreSettingsChanged(payload)),
});

const ConnectedGeneSignature = connect(mapStateToProps, mapDispatchToProps)(GeneSignature);

const MainContainer = withErrorBoundary(ConnectedGeneSignature, {
  label: "Gene signature",
  resetKeys: (props) => [props.data],
});

export { MainContainer as GeneSignature };
