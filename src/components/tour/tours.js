import { ROUTES } from "../../common/routes";

/**
 * Guided tours. A step has a `target` (CSS selector; elements carry
 * `data-tour` attributes), a title and a text; `route` opens a page first.
 * A step whose target is not on the page is shown centred, without a
 * highlight. Module tours leave out the steps whose target the page does not
 * have (for example the gene-list box on a page that starts from one gene),
 * except the steps marked `always`.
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
      input: [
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
      datasets: "Tick the datasets to compare. Only datasets that hold the gene contribute.",
      settings: ["2. Choose the gene", "Select the gene and what to compare: the genes it changes, or the perturbations that change it."],
      run: ["3. Compare", "“Compare datasets” loads the values from each dataset."],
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

/** The tour with this id: "site" or the route of a module page. */
export const tourOf = (id) =>
  id && MODULE_TOURS[id] ? { id, route: id, module: true, ...MODULE_TOURS[id] } : { id: SITE_TOUR, title: "The site in one minute", steps: SITE_STEPS };

/** Whether a page has a tour of its own. */
export const hasTour = (route) => !!MODULE_TOURS[route];
