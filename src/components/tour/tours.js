import { ROUTES } from "../../common/routes";

/**
 * Guided tours. A step has a `target` (CSS selector; elements carry
 * `data-tour` attributes), a title and a text; `route` opens a page first.
 * A step whose target is not on the page is shown centred, without a
 * highlight. Tours of the pages with the settings sidebar leave out the steps
 * whose target the page does not have (for example the gene-list box on a
 * page that starts from one gene), except the steps marked `always`.
 * Every page of the navigation has a tour: e2e/tests/tours.spec.js checks it.
 */
export const SITE_TOUR = "site";

const SITE_STEPS = [
  {
    route: ROUTES.HOME,
    target: '[data-tour="nav"]',
    title: "Start from your question",
    text: "The menu is organised by what you want to know: about one gene, about a gene list, across cell types, about mechanisms, or about your own data. Each entry says what the page does.",
  },
  {
    target: '[data-tour="home-search"]',
    title: "Look up a gene",
    text: "Type a symbol to open its gene page: what happens when it is knocked down, what changes its expression, and which perturbations look like it, in every dataset.",
  },
  {
    route: ROUTES.CORRELATION,
    target: '[data-tour="datasets"]',
    title: "Choose the dataset",
    text: "Every analysis page has its settings on the left. Pick the Perturb-seq dataset(s) here; the filter narrows the list and “About the datasets” opens the catalog.",
  },
  {
    target: '[data-tour="genelist"]',
    title: "Enter your genes",
    text: "Paste a gene list (one per line, or separated by commas). “Example” loads a curated set such as the Mediator complex, and unknown symbols are flagged below the box.",
  },
  {
    target: '[data-tour="run"]',
    title: "Run the analysis",
    text: "The button says what is still missing while it is disabled. Results appear on the right; clusters and selections there have a “Send to…” menu that opens them in another module.",
  },
  {
    target: '[data-tour="share"]',
    title: "Share and reproduce",
    text: "Copy a link that restores this page with all its settings, the request as a Python script or curl command, or a methods and citation text for your paper.",
  },
  {
    target: '[data-tour="workspace"]',
    title: "Keep your gene lists",
    text: "Saved gene lists live in the workspace and are available in every module. Export them to a file to keep a copy.",
  },
];

const DATASETS = '[data-tour="datasets"]';
const GENELIST = '[data-tour="genelist"]';
const EXAMPLE = '[data-tour="example"]';
const SETTINGS = '[data-tour="settings"]';
const RUN = '[data-tour="run"]';
const RESULT = '[data-tour="result"]';
const SHARE = '[data-tour="share"]';

/**
 * Steps of a module page, in the order of the work: what the page answers,
 * dataset, input, example, further settings, run, the result, sharing.
 */
const moduleSteps = ({ about, datasets, input, settings, run, result }) =>
  [
    { target: '[data-tour="intro"]', title: about[0], text: about[1], always: true },
    {
      target: DATASETS,
      title: "1. Choose the dataset",
      text: datasets || "Tick the dataset to analyse. The filter narrows the list; “About the datasets” opens the catalog with cell line, size and licence of each.",
    },
    input && { target: GENELIST, title: input[0], text: input[1] },
    input && {
      target: EXAMPLE,
      title: "No list at hand?",
      text: "“Example” loads a curated set, so you can see a finished result before you enter your own genes.",
    },
    settings && { target: SETTINGS, title: settings[0], text: settings[1] },
    { target: RUN, title: run[0], text: run[1] },
    { target: RESULT, title: result[0], text: result[1], always: true },
    {
      target: SHARE,
      title: "Keep and share the result",
      text: "“Share / reproduce” gives a link that reopens this page with the same settings, the request as Python or curl, and a methods text. Charts and tables have their own export buttons.",
    },
  ].filter(Boolean);

const GENE_REGULATION_STEPS = moduleSteps({
  about: [
    "Gene regulation",
    "Draws the network around one gene: the perturbations that change it (upstream) and the genes its own perturbation changes (downstream).",
  ],
  datasets: "Choose “One dataset” or “Several datasets” at the top of the page, then the dataset(s) here. With several, a link is drawn when the datasets agree.",
  settings: [
    "2. Choose the gene and the threshold",
    "Select the gene, then set how strong an effect must be (|z|) to become a link. A higher threshold or a smaller network gives a clearer picture.",
  ],
  run: ["3. Build the network", "“Build network” draws it. While the button is disabled, the line under it says what is missing."],
  result: [
    "Read the network",
    "Arrows point from a perturbed gene to a gene that changes; the colour gives the direction. Dashed outlines mark broad-effect genes. The link table under the network can be sorted and exported.",
  ],
});

export const MODULE_TOURS = {
  [ROUTES.CORRELATION]: {
    title: "Correlation",
    steps: moduleSteps({
      about: [
        "Correlation",
        "Shows which genes of your list behave alike: genes whose knock-downs have similar effects usually work in the same complex or pathway.",
      ],
      input: ["2. Enter your genes", "Paste at least two genes, one per line or separated by commas. Names the dataset does not hold are flagged under the box."],
      settings: [
        "Optional: what to compare",
        "“Perturbations” groups genes by what their loss does; “Genes” groups them by how their expression is regulated. The other settings can stay as they are for a first run.",
      ],
      run: ["3. Run", "“Run correlation” starts the calculation. While the button is disabled, the line under it says what is missing."],
      result: [
        "Read the map",
        "Each cell is the correlation of two genes; the tree puts similar genes next to each other. Click a branch to select a cluster, then save it, test it for enrichment or send it to another page.",
      ],
    }),
  },
  [ROUTES.DR]: {
    title: "Dimensionality reduction",
    steps: moduleSteps({
      about: [
        "Dimensionality reduction",
        "Places your genes on a two-dimensional map: genes with similar profiles lie close together, and groups show as clusters.",
      ],
      input: ["2. Enter your genes", "Paste at least 10 genes. A map of a few genes says little; some dozens to a few hundred work best."],
      settings: [
        "3. Choose the method",
        "PCA is fast and keeps distances; UMAP, t-SNE and MDE separate groups more clearly. “Precomputed map” shows the whole dataset without waiting.",
      ],
      run: ["4. Run", "The button carries the name of the chosen method. Large lists take up to a minute."],
      result: [
        "Read the map",
        "Each point is a gene, coloured by cluster. Draw a selection with the brush to save the points as a gene list or send them to another page.",
      ],
    }),
  },
  [ROUTES.HEATMAP]: {
    title: "Heatmap",
    steps: moduleSteps({
      about: [
        "Heatmap",
        "Shows the measured values themselves: how each perturbation (column) changes each gene (row), clustered in both directions.",
      ],
      input: [
        "2. Enter the perturbations",
        "The first box takes the perturbations to show as columns (at least two). The second box, if you fill it, limits the rows to the genes you want to see.",
      ],
      settings: [
        "Optional: display",
        "Clustering, colour scale and the number of genes are under “Heatmap display”. The defaults suit a first look.",
      ],
      run: ["3. Draw", "“Draw heatmap” loads the values and clusters them."],
      result: [
        "Read the heatmap",
        "Red is up, blue is down, in z-scores. Click a branch of a tree to select a cluster of genes or perturbations; the panel beside the map tests it for enrichment and sends it on.",
      ],
    }),
  },
  [ROUTES.GENESIGNATURE]: {
    title: "Gene signature",
    steps: moduleSteps({
      about: [
        "Gene signature",
        "Finds the perturbations that switch a set of genes on or off: every perturbation is scored by how it moves your signature.",
      ],
      settings: [
        "2. Write the signature",
        "Write it as a formula such as HSPA5+DDIT3-TUBB: genes after + should go up, genes after − should go down. “Search published signatures” finds named sets.",
      ],
      run: ["3. Score", "“Score signature” computes the score of every perturbation of the dataset."],
      result: [
        "Read the ranking",
        "Perturbations at the top raise the signature, those at the bottom lower it. Select a group to test it for enrichment or to send it to another page.",
      ],
    }),
  },
  [ROUTES.DEREGULATED_GENES]: {
    title: "Deregulated genes",
    steps: moduleSteps({
      about: [
        "Deregulated genes",
        "Finds the genes that a set of perturbations changes in common, for example the shared targets of the subunits of one complex.",
      ],
      datasets: "Tick one dataset, or several to keep only the genes on which the datasets agree.",
      input: ["2. Enter the perturbations", "Paste the perturbed genes whose common effect you want, one per line or separated by commas."],
      settings: ["Optional: thresholds", "Set how strong a change must be and in how many of the perturbations it must be seen."],
      run: ["3. Find", "“Find deregulated genes” returns the genes that pass the thresholds."],
      result: [
        "Read the result",
        "The table gives, per gene, the average change and the number of perturbations that change it; the heatmap shows the same values per perturbation. Up and down lists can be sent to enrichment.",
      ],
    }),
  },
  [ROUTES.EXPRESSIONANALYZER]: {
    title: "Expression analyzer",
    steps: moduleSteps({
      about: [
        "Expression analyzer",
        "Everything one dataset says about one gene: what its perturbation changes, what changes it, and which genes and perturbations resemble it.",
      ],
      datasets: "Choose one dataset. The gene must be measured or perturbed in it.",
      settings: ["2. Choose the gene", "Type a symbol and pick it from the list; previous names of a gene are accepted."],
      run: ["3. Analyse", "“Analyze expression” loads the four views of the gene."],
      result: [
        "Read the tabs",
        "The tabs hold the genes it changes, the perturbations that change it, similar perturbations and co-regulated genes, each with a chart and a table. Rows can be sent to another page.",
      ],
    }),
  },
  [ROUTES.MULTIDATASET_COMPARISON]: {
    title: "Multi-dataset comparison",
    steps: moduleSteps({
      about: [
        "Multi-dataset comparison",
        "Puts the effects of one gene in several genome-wide datasets side by side, to see what holds in every cell type and what is specific to one.",
      ],
      settings: [
        "1. Choose the datasets and the gene",
        "Tick the genome-wide datasets to compare, select the gene, and choose what to compare: the genes it changes, or the perturbations that change it.",
      ],
      run: ["2. Compare", "“Compare datasets” loads the values from each dataset."],
      result: [
        "Read the comparison",
        "Each column is a dataset; the average and the rank in each dataset show whether an effect is shared. Values of different datasets are on different scales, so compare ranks first.",
      ],
    }),
  },
  [ROUTES.PATHFINDER]: {
    title: "Pathfinder",
    steps: moduleSteps({
      about: [
        "Pathfinder",
        "Explains a list of changed genes by knock-down paths among them: which of your genes, when lost, lowers or raises the others.",
      ],
      datasets: "Choose one knock-down dataset. Overexpression and drug datasets cannot be used here.",
      input: [
        "2. Enter your genes",
        "The first list takes the genes that go down in your experiment; the second, optional, the genes that go up. At least two genes are needed.",
      ],
      settings: ["Optional: path settings", "Set the minimum effect of a link and whether broad-effect genes may be intermediates."],
      run: ["3. Find paths", "“Find paths” searches the links among your genes."],
      result: [
        "Read the paths",
        "An arrow from A to B means that the knock-down of A changes B. Genes with many outgoing arrows are candidates for the cause of your signature. Dashed outlines mark broad-effect genes.",
      ],
    }),
  },
  [ROUTES.GENE_REGULATION]: { title: "Gene regulation", steps: GENE_REGULATION_STEPS },
  [ROUTES.GENE_REGULATION_ENHANCED]: { title: "Gene regulation", steps: GENE_REGULATION_STEPS, listed: false },
};

// ---- pages without the settings sidebar. `example` is opened when the page
// would otherwise be empty, so the tour has a result to point at.
const INTRO = '[data-tour="intro"]';
const SEARCH = '[data-tour="search"]';
const tab = (label) => `[role="tablist"][aria-label="${label}"]`;
const testId = (id) => `[data-testid="${id}"]`;

const PAGE_TOURS = {
  [ROUTES.GENE]: {
    title: "Gene page",
    about: "Everything the datasets say about one gene, on one page.",
    example: `${ROUTES.GENE}?symbol=ATF4`,
    steps: [
      { target: SEARCH, title: "1. Type a gene", text: "Type a symbol and pick it from the list. Previous names of a gene are accepted. The tour shows ATF4 as an example." },
      { target: '[data-tour="summary"]', title: "What the gene is", text: "The name and a short description of the gene, with links to other resources and to the pages of GeneSetR that continue from here." },
      { target: 'nav[aria-label="Sections of this page"]', title: "Jump to a section", text: "The page is long. This menu stays in view and moves to a section; sections without data for this gene are left out." },
      { target: "#gene-overview", title: "At a glance", text: "In how many datasets the gene is perturbed and measured, and how many genes its perturbation changes in each dataset." },
      { target: "#gene-consensus", title: "All datasets combined", text: "The effects that reproduce: genes that change when this gene is knocked down, and knock-downs that change this gene, each with the number of cell contexts that agree." },
      { target: "#gene-datasets", title: "Per dataset", text: "The same questions answered one dataset at a time. “Open in” loads the gene into the full analysis page for that dataset." },
    ],
  },
  [ROUTES.DRUG]: {
    title: "Explore a drug",
    about: "One drug of the Tahoe-100M screen across cancer cell lines.",
    example: `${ROUTES.DRUG}?id=BORTEZOMIB`,
    steps: [
      { target: SEARCH, title: "1. Find a drug", text: "Search by the name of the drug, by a target gene or by a mechanism. The tour shows bortezomib as an example." },
      { target: '[data-tour="summary"]', title: "What the drug is", text: "Mechanism and target genes, with links to ChEMBL, DrugBank, clinical trials and the gene pages of the targets." },
      { target: testId("drug-response"), title: "Response by cell line and dose", text: "How strongly each cell line responds at each of the three doses. A drug that changes little in a cell line tells you little about that line." },
      { title: "Further down the page", text: "The genes the drug changes, the drugs with the most similar profile, and the gene knock-downs that mimic or reverse it. Each table can be exported or sent to another page." },
    ],
  },
  [ROUTES.INTEGRATED]: {
    title: "Integrated analysis",
    about: "One answer from all knock-down and knock-out datasets instead of one dataset at a time.",
    example: `${ROUTES.INTEGRATED}?mode=gene&symbol=ATF4`,
    steps: [
      { target: INTRO, title: "Integrated analysis", text: "Combines every knock-down and knock-out dataset into one answer and says in how many datasets and cell contexts each effect is seen." },
      { target: tab("Mode"), title: "1. Choose what you start from", text: "One gene, a signature (genes that go up and genes that go down), or a set of perturbed genes whose common effect you want." },
      { target: SEARCH, title: "2. Enter the gene", text: "Type a symbol. The tour shows ATF4. In the other two modes you paste gene lists here instead." },
      { target: '[role="tablist"][aria-label^="Views of"]', title: "3. Choose the side", text: "“As a perturbation” lists what the knock-down of the gene changes; “As a measured gene” lists the knock-downs that change the gene." },
      { target: testId("integrated-coverage"), title: "Check the coverage", text: "The cell contexts that contribute. An effect seen in one context only is not a consensus, whatever its size." },
      { title: "Read the table", text: "Meta z is the combined effect, q its false discovery rate, and “contexts” the number of cell contexts that agree. “Minimum contexts” keeps only effects seen in several." },
    ],
  },
  [ROUTES.ATLAS]: {
    title: "Function atlas",
    about: "Maps of genes that act together, their modules and predicted functions.",
    steps: [
      { target: INTRO, title: "Function atlas", text: "Places genes on two maps, by what their knock-down does and by how they are regulated. Genes that lie together usually work together." },
      { target: tab("Part of the atlas"), title: "Five parts", text: "Map, the modules found on it, predicted functions of genes, pathways and the knock-downs that move them, and a comparison of your own gene list." },
      { target: testId("atlas-map"), title: "The map", text: "Each point is a gene, coloured by module. Zoom with the wheel; click a point to open the gene with its partners and predicted functions." },
      { target: testId("atlas-module-list"), title: "Modules of the map", text: "Each module is named after its most enriched gene set. Click one to see its members and how stable the module is." },
      { title: "Predicted functions", text: "On the “Predicted functions” tab every prediction has a confidence measured on genes of known function. Predictions that may come from a neighbouring gene are hidden unless you ask for them." },
    ],
  },
  [ROUTES.SCREEN]: {
    title: "In silico screen",
    about: "Knock-downs that switch a pathway or your own gene list on or off.",
    example: `${ROUTES.SCREEN}?lib=hallmark&set=Cholesterol%20Homeostasis`,
    steps: [
      { target: INTRO, title: "In silico screen", text: "Ranks every perturbed gene by how far its knock-down raises or lowers a gene programme. The readout is the mRNA of the programme’s genes." },
      { target: tab("Input"), title: "1. Choose what you start from", text: "A pathway from the libraries, your own list of genes that go up and down, or a differential-expression table from your experiment." },
      { target: tab("Scope"), title: "2. Choose where to score", text: "All datasets combined gives the knock-downs that work in several cell contexts; one dataset gives the full ranking in that cell line." },
      { target: testId("atlas-pathway"), title: "Read the ranking", text: "Knock-downs that lower the programme are needed for it; those that raise it normally hold it down. The tour shows cholesterol homeostasis as an example." },
    ],
  },
  [ROUTES.CELL_CYCLE]: {
    title: "Cell cycle",
    about: "Perturbations that push cells into G1, S or G2/M.",
    steps: [
      { target: INTRO, title: "Cell cycle", text: "Shows which perturbations change the share of cells in G1, S or G2/M, compared with control cells of the same batches." },
      { target: tab("Cell-cycle views"), title: "1. Choose a view", text: "Explore one dataset, follow one gene through all datasets, compare datasets, or read how the phases were called and which datasets have them." },
      { target: testId("cc-dataset-view"), title: "2. Read the dataset", text: "Each point is a perturbation; its position gives the shift in the phases. The tables list the strongest shifts with their false discovery rate. Click a row for the detail." },
    ],
  },
  [ROUTES.INTERACTIONS]: {
    title: "Genetic interactions",
    about: "What two genes do together beyond the sum of the two.",
    steps: [
      { target: INTRO, title: "Genetic interactions", text: "For pairs of genes perturbed in the same cell: what the pair does that the two genes alone do not add up to." },
      { target: testId("interaction-classes"), title: "1. Filter by class", text: "Each pair is put in a class: more than the sum, less than the sum, one gene dominates, or something new. Click a class to show only its pairs." },
      { target: testId("interaction-overview"), title: "2. Pick a pair", text: "Each point is a pair. Its position says how far it departs from the sum of the two genes. Click a point to open the pair." },
      { target: testId("interaction-pairs-card"), title: "Or choose from the list", text: "The same pairs as a table, with a search for a gene. An opened pair shows the genes that respond differently from the sum." },
    ],
  },
  [ROUTES.TF_REGULATORS]: {
    title: "TF regulators",
    about: "Transcription factors that switch a gene set on or off.",
    steps: [
      { target: INTRO, title: "TF regulators", text: "Scores every transcription factor twice, by overexpression and by knock-down, for its effect on your genes." },
      { target: '[data-tour="input"]', title: "1. Enter your signature", text: "Genes that go up in the first box, genes that go down in the second. Either may be empty. The examples below the boxes load a known signature." },
      { target: '[data-tour="start"]', title: "2. Find the regulators", text: "The button is enabled once enough genes are entered." },
      { title: "Read the result", text: "A TF that raises your signature when overexpressed and lowers it when knocked down is a supported activator; the reverse is a supported repressor. TFs with one kind of evidence are listed apart." },
    ],
  },
  [ROUTES.GENELISTCOMPARE]: {
    title: "Gene lists",
    about: "Your saved gene lists and their overlaps.",
    steps: [
      { target: INTRO, title: "Gene lists", text: "Holds the gene lists you saved anywhere on the site and compares them with each other." },
      { target: '[data-tour="lists"]', title: "1. Choose the lists", text: "Tick the lists to compare. You can also create a list here or import one from a text, CSV or GMT file." },
      { target: testId("genelist-summary"), title: "2. Read the overlap", text: "With two or more lists ticked: how many genes all share, and UpSet and Venn diagrams below. Click a part of a diagram to select its genes." },
      { title: "Use an overlap", text: "A selected overlap can be saved as a new list, tested for enrichment or sent to another page." },
    ],
  },
  [ROUTES.PROJECT_SIGNATURE]: {
    title: "Project my signature",
    about: "Perturbations that mimic or reverse your own result.",
    steps: [
      { target: INTRO, title: "Project my signature", text: "Compares a differential-expression result of your own with every perturbation profile and finds those that look the same or the opposite." },
      { target: '[data-tour="input"]', title: "1. Signature, datasets, measure", text: "Paste or upload a DESeq2, edgeR, limma or Seurat table, tick the datasets to compare with and keep the suggested similarity measure for a first run." },
      { target: '[data-tour="start"]', title: "2. Find matching perturbations", text: "The line under the button says what is missing while it is disabled." },
      { target: '[data-tour="output"]', title: "Read the result", text: "Perturbations at the top mimic your condition, those at the bottom reverse it. A strong mimic suggests that your condition acts through that gene or its pathway." },
    ],
  },
  [ROUTES.DATASETS]: {
    title: "Datasets",
    about: "Every dataset with its cell line, size, processing, citation and licence.",
    steps: [
      { target: INTRO, title: "Datasets", text: "The catalogue of everything GeneSetR holds: genetic screens and the drug screen." },
      { target: '[data-tour="filters"]', title: "Find a dataset", text: "Search by name, cell line or organ, or narrow the list by scope, cell line and perturbation type." },
      { target: '[data-tour="cards"] article', title: "Read a card", text: "Cell line, perturbation type, numbers of perturbations, genes and cells, and how well known complexes are recovered. “How it was processed” gives the details; citation and licence are at the bottom. The buttons open the dataset in an analysis page." },
    ],
  },
  [ROUTES.UPLOAD_DATASET]: {
    title: "Upload a dataset",
    about: "Analyse your own matrix with every module.",
    steps: [
      { target: INTRO, title: "Upload a dataset", text: "Brings your own Perturb-seq matrix into GeneSetR. The file is processed on the server and deleted after 48 hours." },
      { target: '[data-tour="requirements"]', title: "1. Check the format", text: "Open this line for what the file must look like: which rows and columns, which file types and how large." },
      { target: '[aria-label="Choose a file to upload"]', title: "2. Choose the file", text: "Drop the file here or click to choose it, then give the dataset a name. Progress is shown while it is processed." },
      { title: "3. Use it", text: "When processing has finished, the dataset appears in the dataset list of every analysis page of this browser session." },
    ],
  },
};

Object.entries(PAGE_TOURS).forEach(([route, tour]) => {
  MODULE_TOURS[route] = { ...tour, standalone: true };
});

/** The tour with this id: "site" or the route of a module page. */
export const tourOf = (id) =>
  id && MODULE_TOURS[id] ? { id, route: id, module: true, ...MODULE_TOURS[id] } : { id: SITE_TOUR, title: "The site in one minute", steps: SITE_STEPS };

/** Whether a page has a tour of its own. */
export const hasTour = (route) => !!MODULE_TOURS[route];
