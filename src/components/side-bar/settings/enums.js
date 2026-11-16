const SettingsTypes = {
  CORE_SETTINGS: "Core Settings",
  CORRELATION_SETTINGS: "Correlation Settings",
  DR_METHOD_SELECTOR: "DR Method Selector",
  PCA_SETTINGS: "PCA Settings",
  CLUSTERING_SETTINGS: "Clustering Settings",
  MDE_SETTINGS: "MDE Settings",
  UMAP_SETTINGS: "UMAP Settings",
  TSNE_SETTINGS: "tSNE Settings",
  HEAT_MAP: "Clustering",
  HEAT_MAP_TARGET_GENE_LIST: "Target Gene List",
  INCHLIB_SETTINGS: "Heatmap Display",
  PATH_FINDER_SETTINGS: "Path Explorer Settings",
  GRAPHMAP_SETTINGS: "Gene Regulation Settings",
  SCATTERPLOT_SETTINGS: "Scatter Plot Settings",
  GENESETENRICHMENT_SETTINGS: "GSEA Settings",
  GENE_SIGNATURE_SETTINGS: "Gene Signature Settings",
  EXPRESSION_ANALYZER_SETTINGS: "Expression Analyzer Settings",
  GENELIST_COMPARE_SETTINGS: "Genelist Comparer Settings",
  MULTIDATASET_COMPARISON_SETTINGS: "Multi-Dataset Comparison Settings",
  PRECOMPUTED_DR_SETTINGS: "Pre-computed DR Settings",
};

const ClusteringSettingsTypes = {
  MINIMUM_CLUSTER_SIZE: "minimumClusterSize",
  CLUSTERING_METRIC: "clusteringMetric",
  CLUSTERING_METHOD: "clusteringMethod",
  MINIMUM_SAMPLES: "minimumSamples",
  CLUSTER_SELECTION_EPSILON: "clusterSelectionEpsilon",
};

const PcaSettingsTypes = {
  NUMBER_OF_COMPONENTS: "numberOfComponents",
};

const CoreSettingsTypes = {
  CELL_LINE: "cellLine",
  DATA_TYPE: "dataType",
  PETURBATION_LIST: "peturbationList",
  TARGET_LIST: "targetGeneList",
  SIGNATURE_FORMULA: "signatureFormula",
  GRAPH_TYPE: "graphType",
  DATASETLIST: "datasetList",
  CURRENT_MODULE: "currentModule",
  MIXSCAPE_PERTURBED: "mixscapePerturbed",
  MIXSCAPE_ALL: "mixscapeAll",
  DATASET_ADDED: "datasetAdded",
  LAST_TASK_ID: "lastTaskID",
  SELECTED_DATASETS: "selectedDatasets",
};

const GraphmapSettingsTypes = {
  REPULSION: "repulsion",
  LAYOUT: "layout",
  ISOLATED_NODES: "isolatednodes",
  TARGET_LIST: "targetGeneList",
  GRAPH_TYPE: "graphType",
};

const CorrelationSettingsTypes = {
  ROW_DISTANCE: "row_distance",
  COLUMN_DISTANCE: "column_distance",
  ROW_LINKAGE: "row_linkage",
  COLUMN_LINKAGE: "column_linkage",
  AXIS: "axis",
  NORMALIZE: "normalize",
  WRITE_ORGINAL: "write_original",
  CORRTYPE: "corrType",
  ROW_COL_SAMEORDER: "row_col_sameorder",
  TRIM_ENABLED: "trimEnabled",
  TRIM_THRESHOLD: "trimThreshold",
  SELECTED_DATASETS: "selectedDatasets",
  COMBINE_METHOD: "combineMethod",
};
const InchlibSettingsTypes = {
  COLOR_SCALE: "color_scale",
  WIDTH_RATIO: "width_ratio",
  DRAW_ROW_IDS: "draw_row_ids",
  SHOW_COLUMN_NAMES: "show_column_names",
  SHOW_ROW_DENDROGRAM: "show_row_dendrogram",
  SHOW_COLUMN_DENDROGRAM: "show_column_dendrogram",
  COLOR_RANGE_AUTO: "color_range_auto",
  ROW_SCALING: "row_scaling",
  SQUARE_CELLS: "square_cells",
  HEATMAP_VIEW: "heatmap_view",
  COLOR_PERCENTILE_MIN: "color_percentile_min", 
  COLOR_PERCENTILE_MAX: "color_percentile_max", 
  MAX_COLUMN_WIDTH: "max_column_width",
  MAX_ROW_HEIGHT: "max_row_height",
  SHOW_CELL_VALUES: "show_cell_values",
  MAX_DENDROGRAM_WIDTH: "max_dendrogram_width",
  MAX_DENDROGRAM_HEIGHT: "max_dendrogram_height",
  DENDROGRAM_LINE_WIDTH: "dendrogram_line_width",
};

const MdeSettingsTypes = {
  NUMBER_OF_COMPONENTS: "numcomponents",
  PREPROCESSING_METHOD: "preprocessingMethod",
  MDE_CONTRSAINT: "pyMdeConstraint",
  REPULSIVE_FRACTION: "repulsiveFraction",
};

const UmapSettingsTypes = {
  NUMBER_OF_COMPONENTS: "numcomponents",
  MINIMUM_DISTANCE: "min_dist",
  NUMBER_OF_NEIGHBOURS: "n_neighbors",
  METRIC: "metric",
};

const TsneSettingsTypes = {
  NUMBER_OF_COMPONENTS: "numcomponents",
  METRIC: "metric",
  PERPLEXITY: "perplexity",
  EARLY_EXAGGERATION: "earlyExaggeration",
  LEARNING_RATE: "learning_rate",
  NUMBER_OF_ITERATIONS: "n_iter",
};

const GeneRegulationSettingsTypes = {
  SELECTED_GENE: "selectedGene",
  // applied on Run
  Z_FILTER: "zFilter",
  CORR_FILTER: "corrFilter",
  NETWORK_SIZE: "networkSize",
  TOPK_UPSTREAM: "topkUpstream",
  TOPK_DOWNSTREAM: "topkDownstream",
  CORR_TOPK: "corrTopk",
  SECOND_TOPK: "secondTopk",
  MAX_NODES: "maxNodes",
  MAX_EDGES: "maxEdges",
  COMBINE_METHOD: "combineMethod",
  // applied instantly
  SHOW_UPSTREAM: "showUpstream",
  SHOW_DOWNSTREAM: "showDownstream",
  SHOW_CORRELATED: "showCorrelated",
  SHOW_SECOND_ORDER: "showSecondOrder",
  SIMPLIFIED_VIEW: "simplifiedView",
  HIDE_NONSPECIFIC: "hideNonspecific",
  MIN_NEIGHBOURS: "minNeighbours",
  NODE_STYLE: "nodeStyle",
};
// Both network pages use the same settings
const GeneRegulationCoreSettingsTypes = GeneRegulationSettingsTypes;

const HeatMapSettingsTypes = {
  ROW_DISTANCE: "row_distance",
  COLUMN_DISTANCE: "column_distance",
  ROW_LINKAGE: "row_linkage",
  COLUMN_LINKAGE: "column_linkage",
  AXIS: "axis",
  NORMALIZE: "normalize",
  WRITE_ORGINAL: "write_original",
};

const PathFinderSettingsTypes = {
  UPREGULATED_GENES: "upgeneList",
  CUTOFF: "cutoff",
  DEPTH: "depth",
  CHECK_BIOGRID: "BioGridData",
  REPULSION: "repulsion",
  LAYOUT: "layout",
  SHOW_LABELS: "showLabels",
  MAX_NODE_SIZE: "maxNodeSize",
  LABEL_SIZE: "labelSize",
  MIN_NEIGHBOUR_COUNT: "minNeighbourCount",
  MAX_NODES: "maxNodes",
  SELECTED_DATASETS: "selectedDatasets",
  COMBINATION_STRATEGY: "combinationStrategy",
};

const ScatterPlotSettingsTypes = {
  GENES_TO_LABEL: "genesTolabel",

  HIGHLIGHT_CLUSTERS: "highlightClusters",
  SYMBOL_SIZE: "symbolSize",
  CLUSTER_PROB: "clusterProb",
  LABEL_LOC: "labelLoc",
  LABEL_SIZE: "labelSize",
  SHOW_LABELS: "showLabels",
  AUTOROTATE: "autorotate",
  ROTATION_SPEED: "rotationSpeed",
  PROJECTION: "projection",
};

const GeneSetEnrichmentSettingsTypes = {
  DATASETS: "gseaDatasets",
  GENELIST: "genes",
  ISBARGRAPH: "isBargraph",
};

const GeneSignatureSettingsTypes = {
  FILTER: "filter",
  GENES_TO_LABEL: "genesTolabel",
  SELECTED_DATASETS: "selectedDatasets",
};

const ExpressionAnalyzerSettingsTypes = {
  FILTER: "filter",
  GENES_TO_LABEL: "genesTolabel",
  SELECTED_GENE: "selectedGene",
  CORRTYPE: "corrType",
  TARGET_LIST: "targetList",
  ABSOLUTE_Z_SCORE: "absoluteZScore",
  CORR_CUTOFF: "corr_cutoff",
};

const GenelistCompareSettingsTypes = {
  SHOWVENN: "showvenn",
  SHOW: "showcomparison",
  GENELISTS: "genelists",
  SELECTEDLISTS: "selectedlists",
  MODE: "mode",
  THEME: "theme",
  ORDER: "order",
  MINSETMEMBER: "minsetmember",
  MAXSETMEMBER: "maxsetmember",
  BARPADDING: "barpadding",
  DOTPADDING: "dotpadding",
  CHARTFONTSIZE: "chartfontsize",
  LABELFONTSIZE: "labelfontsize",
  SETLABELFONTSIZE: "setlabelfontsize", // New: specific font size for set labels
  VENNDIAGRAMFONTSIZE: "venndiagramfontsize", // New: font size for Venn diagram text
  FONTFAMILY: "fontfamily", // New: font family setting
  FONTWEIGHT: "fontweight", // New: font weight setting
  FONTSTYLE: "fontstyle", // New: font style setting
  SETHEIGHTRATIO: "setheightratio",
  SETWIDTHRATIO: "setwidthtratio",
  SETTOLABEL: "settolabel",
  WIDTHRATIOS: "widthRatios",
};

const MultiDatasetComparisonSettingsTypes = {
  SELECTED_GENE: "selectedGene",
  CORR_TYPE: "corrType",
  TARGET_LIST: "targetList",
  SELECTED_DATASETS: "selectedDatasets",
};

const DeregulatedGenesSettingsTypes = {
  TOP_N_GENES: "topNGenes",
  MIN_PERTURBATIONS: "minPerturbations",
  MIN_PERTURBATIONS_TYPE: "minPerturbationsType",
  Z_SCORE_THRESHOLD: "zScoreThreshold",
  REQUIRE_SAME_DIRECTION: "requireSameDirection",
  MIN_DATASETS: "minDatasets",
  SELECTED_DATASETS: "selectedDatasets",
  DIRECTION_MODE: "directionMode",
  FILTER_BLACKLIST_ENABLED: "filterBlacklistEnabled",
};

const PrecomputedDrSettingsTypes = {
  HVG_STRATEGY: "hvgStrategy",
  N_HVGS: "nHvgs",
  DR_METHOD: "drMethod",
  SELECTED_CELL_LINES: "selectedCellLines",
  COLOR_BY: "colorBy",
  CONCATENATION_MODE: "concatenationMode",
  N_TOP_GENE_CELLLINES: "nTopGeneCelllines",
  USE_COMMON_PERTURBATIONS: "useCommonPerturbations",
  USE_BATCH_CORRECTION: "useBatchCorrection",
  BATCH_CORRECTION_THETA: "batchCorrectionTheta",
  BATCH_CORRECTION_MAX_ITER: "batchCorrectionMaxIter",
};

const GeneRegulationEnhancedSettingsTypes = GeneRegulationSettingsTypes;

export {
  SettingsTypes,
  ClusteringSettingsTypes,
  PcaSettingsTypes,
  CoreSettingsTypes,
  CorrelationSettingsTypes,
  MdeSettingsTypes,
  UmapSettingsTypes,
  TsneSettingsTypes,
  GeneRegulationSettingsTypes,
  GeneRegulationCoreSettingsTypes,
  GeneRegulationEnhancedSettingsTypes,
  HeatMapSettingsTypes,
  PathFinderSettingsTypes,
  GraphmapSettingsTypes,
  ScatterPlotSettingsTypes,
  GeneSetEnrichmentSettingsTypes,
  GeneSignatureSettingsTypes,
  ExpressionAnalyzerSettingsTypes,
  PrecomputedDrSettingsTypes,
  GenelistCompareSettingsTypes,
  InchlibSettingsTypes,
  MultiDatasetComparisonSettingsTypes,
  DeregulatedGenesSettingsTypes,
};
