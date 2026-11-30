/**
 * Help text of every page: what you give it and what you get back. The Help
 * page lists them in the groups of the navigation (name and one-line
 * description come from there); `demo` is the label of the page's video.
 */
import { ROUTES } from "../common/routes";

export const MODULE_GUIDE = {
  [ROUTES.GENE]: {
    give: "One gene symbol (any current or previous name).",
    get: "A summary across all datasets: what its perturbation changes, what changes it, its partners and predicted functions, whether the effect is conserved between cell types, drugs that target or mimic it, and the transcription factors that regulate it.",
    tip: "Start here. Each section has an “Open in” button that loads the gene into the full module.",
  },
  [ROUTES.DRUG]: {
    give: "One drug of the Tahoe-100M screen, by name, target gene or mechanism.",
    get: "The strength of the response in every cell line at three doses, the genes it changes, the drugs with the most similar profile and the knock-downs that mimic or reverse it.",
  },
  [ROUTES.GENE_REGULATION]: {
    give: "One gene and a dataset (or several datasets to combine), with a threshold for the effect size.",
    get: "A network: the perturbations that change the gene (upstream), the genes it changes (downstream) and the links among them, with a link table to export.",
    tip: "Raise the threshold or choose a smaller network when the picture is too dense.",
    demo: "Gene regulation",
  },
  [ROUTES.EXPRESSIONANALYZER]: {
    give: "One gene and one dataset.",
    get: "Four ranked tables (genes it changes, perturbations that change it, perturbations with a similar profile, genes with a similar response) and the cell-cycle effect of its knock-down.",
  },
  [ROUTES.CELL_CYCLE]: {
    give: "A dataset, or a gene to follow through all datasets.",
    get: "The perturbations that shift cells into G1, S or G2/M compared with control cells of the same batches, with a false discovery rate.",
  },
  [ROUTES.INTEGRATED]: {
    give: "A gene, a signature (genes up and down) or a list of perturbed genes.",
    get: "One answer from all knock-down and knock-out datasets: the combined effect (meta z), its false discovery rate and the number of cell contexts that show it.",
    tip: "Use “Minimum contexts” to keep only effects seen in several cell types.",
  },
  [ROUTES.ATLAS]: {
    give: "A gene, a module, a pathway or your own gene list.",
    get: "Two maps of gene function, their modules, predicted functions with a measured confidence, and the knock-downs that move a pathway.",
    tip: "“Highlight understudied genes” marks genes without a GO term next to their well-known partners.",
  },
  [ROUTES.SCREEN]: {
    give: "A pathway, your own gene list (up and down), or a differential-expression table.",
    get: "Every perturbed gene ranked by how far its knock-down lowers or raises the programme, in all datasets combined or in one dataset.",
  },
  [ROUTES.CORRELATION]: {
    give: "A list of genes (at least two) and one or more datasets.",
    get: "A clustered map of how alike their knock-down profiles are. Click a cluster to save it or test it for enrichment.",
    tip: "Compare “Perturbations” to group genes by what their loss does, “Genes” to group them by how they are regulated.",
    demo: "Correlation",
  },
  [ROUTES.DR]: {
    give: "A list of at least 10 genes and a method (PCA, UMAP, t-SNE or MDE).",
    get: "A two-dimensional map with clusters; select points with the brush to save them as a gene list.",
    demo: "Dimensionality reduction",
  },
  [ROUTES.HEATMAP]: {
    give: "Perturbations (columns) and, optionally, the genes to show (rows).",
    get: "The z-scores themselves, clustered, with zoom, annotation tracks and enrichment of every cluster.",
    demo: "Heatmap",
  },
  [ROUTES.GENESIGNATURE]: {
    give: "A signature as a formula, for example HSPA5+DDIT3-TUBB (+ should go up, − should go down).",
    get: "Every perturbation scored by the signature: those that switch it on and those that switch it off, in one dataset or several.",
    tip: "“Search published signatures” finds MSigDB sets by name.",
    demo: "Gene signature",
  },
  [ROUTES.DEREGULATED_GENES]: {
    give: "A set of perturbations and a dataset.",
    get: "The genes most of these perturbations change in the same direction, with how many of them do and by how much.",
  },
  [ROUTES.TF_REGULATORS]: {
    give: "Genes that go up and genes that go down.",
    get: "Transcription factors that act as activators or repressors of the set, supported by overexpression and by knock-down.",
  },
  [ROUTES.GENELISTCOMPARE]: {
    give: "The gene lists you saved anywhere on the site, or lists you import.",
    get: "Overlaps (UpSet and Venn diagrams), a similarity matrix with a test for each pair, and enrichment of any overlap.",
  },
  [ROUTES.MULTIDATASET_COMPARISON]: {
    give: "One gene and the genome-wide datasets to compare.",
    get: "Its effects side by side in each dataset, with the rank in each and the average.",
  },
  [ROUTES.DATASETS]: {
    give: "Nothing: a catalogue with filters.",
    get: "Every dataset with cell line, perturbation type, size, quality, how it was processed, citation and licence.",
  },
  [ROUTES.PATHFINDER]: {
    give: "The genes that go down in your experiment (first list) and, optionally, the genes that go up (second list).",
    get: "Knock-down paths that connect them: which of your genes could explain the change of the others.",
    demo: "Path Explorer",
  },
  [ROUTES.INTERACTIONS]: {
    give: "A pair of genes of the combinatorial screen, or a gene.",
    get: "What the pair does beyond the sum of the two genes: the class of the interaction and the genes that respond differently.",
  },
  [ROUTES.PROJECT_SIGNATURE]: {
    give: "A differential-expression table from your own experiment (DESeq2, edgeR, limma or Seurat).",
    get: "The perturbations and drugs whose profiles mimic or reverse it.",
  },
  [ROUTES.UPLOAD_DATASET]: {
    give: "Your own expression matrix (CSV, TSV, TXT or an aggregated h5ad file), up to 100 MB.",
    get: "A temporary dataset, visible only to you for 48 hours, that every module can use.",
  },
};

/** Questions people ask, with short answers. `to` links to the page that helps. */
export const FAQ = [
  {
    q: "What does a z-score of 5 mean?",
    a: "The gene changed by five standard deviations of what groups of unperturbed control cells give. Beyond ±3 is a clear change; red is up, blue is down. In a knock-down screen, a gene that falls when X is lost is one that X normally keeps up.",
  },
  {
    q: "Which dataset should I choose?",
    a: "If the question is not about one cell type, do not choose: the gene page, the Integrated analysis and the In silico screen combine all datasets. For a per-dataset module, start with a genome-wide screen (the K562 genome-wide screen has the best complex recovery), then check the result in a second cell type.",
  },
  {
    q: "My gene is not in a dataset. Why?",
    a: "Focused screens perturb only a few hundred or thousand genes, and a gene must be expressed in the cell line to be measured. The gene page lists the datasets that perturb or measure it.",
  },
  {
    q: "The gene I knocked down has no effect. Is it not a regulator?",
    a: "Not necessarily. Check its own expression on the gene page: a z near zero means the knock-down did not work. Small screens also have little power, and some effects exist only in other cell types.",
  },
  {
    q: "What is the “possible collateral knock-down” notice?",
    a: "The guides against your gene also lower a second gene, often a neighbour that shares the promoter, whose loss could explain the profile. Confirm such a result with an independent guide or siRNA.",
  },
  {
    q: "Can I use gene names from an older paper?",
    a: "Yes. Every gene box accepts previous symbols and aliases and shows the current symbol.",
  },
  {
    q: "Where are my saved gene lists?",
    a: "In your browser, not on the server. Open the Workspace in the top bar to see, export or import them. Clearing the browser data removes them.",
  },
  {
    q: "How do I share or reproduce a result?",
    a: "Use “Share / reproduce” under the Run button: it gives a link that reopens the analysis with the same settings, the request as Python or curl, and a methods paragraph with the citations.",
  },
  {
    q: "Can I download the data?",
    a: "Every table exports as CSV, TSV or Excel and every chart as PNG, SVG or PDF. The API returns any value of any dataset. The raw data are at the source linked on each dataset card.",
  },
  {
    q: "May I use GeneSetR and its results commercially?",
    a: "The site is free to use. Results inherit the licence of the datasets they come from: most allow any use, but the HCT116 and HEK293 genome-wide screens (and tables merged from them) are for non-commercial use. The licence is on each dataset card.",
  },
  {
    q: "How do I cite GeneSetR?",
    a: "Cite the GeneSetR paper given at the bottom of the start page and the papers of the datasets you used. “Methods & citation” in the Share menu writes both for a given analysis.",
  },
];
