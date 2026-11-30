/**
 * The terms the pages use, each in one or two plain sentences. Shown on the
 * Methods page; `glossaryText(id)` gives the text for a tooltip, so a term is
 * explained with the same words everywhere.
 */
export const GLOSSARY = [
  { id: "auroc", term: "AUROC", text: "Area under the ROC curve: the chance that a true pair scores higher than a random pair. 0.5 is chance, 1 is perfect." },
  { id: "broad-effect", term: "Broad-effect (nonspecific)", text: "A perturbation that changes very many genes, or a gene that responds to very many perturbations: the top 5 % of a dataset by number of strong effects. Hits among them are rarely specific." },
  { id: "collateral", term: "Collateral knock-down", text: "A second gene whose mRNA falls strongly under the guides against a gene, and whose own loss could explain the profile." },
  { id: "complex-recovery", term: "Complex recovery", text: "Quality measure of a dataset: how well the similarity of knock-down profiles tells members of the same protein complex (CORUM) from other gene pairs." },
  { id: "confidence", term: "Confidence (predicted function)", text: "The share of equally strong predictions that are an existing annotation of the gene, measured on annotated genes. A lower bound, because annotation is incomplete." },
  { id: "contexts", term: "Contexts", text: "Distinct cell types or conditions. Several datasets can share one context, so the number of contexts that show an effect is the number of independent reproductions." },
  { id: "crispri", term: "CRISPRi, CRISPRa, CRISPR-KO", text: "CRISPRi lowers the transcription of a gene (knock-down), CRISPR-KO destroys the gene (knock-out), CRISPRa switches it on (activation)." },
  { id: "fdr", term: "FDR and q", text: "False discovery rate. Among all results with q below 0.05, about 5 % are expected to be false. Calculated with the Benjamini-Hochberg method." },
  { id: "gain", term: "Gain of function", text: "A screen that switches genes on (CRISPRa, overexpression). Directions read the other way round than in a knock-down screen." },
  { id: "hdbscan", term: "HDBSCAN", text: "A clustering method that finds dense groups of points and leaves the points between them unassigned." },
  { id: "inert", term: "Inert perturbation", text: "A knock-down of a gene the cells do not express, or a treatment without effect. It shows what a profile looks like when nothing happens, and is used as a negative control." },
  { id: "linkage", term: "Linkage and distance", text: "Settings of hierarchical clustering: the distance says how different two profiles are, the linkage how the distance between two groups is taken (average, complete, Ward)." },
  { id: "mde", term: "MDE", text: "Minimum-distortion embedding: a method, like UMAP and t-SNE, that draws high-dimensional profiles on a plane so that similar ones are close." },
  { id: "meta-z", term: "Meta z", text: "One z-score from several datasets: their sum divided by the square root of their number (Stouffer's method). It grows when datasets agree." },
  { id: "module", term: "Module", text: "A group of genes on a map of the Function atlas that are linked to each other more than to the rest: often a complex or a pathway." },
  { id: "neighbour", term: "Neighbour effect", text: "CRISPRi can silence a second gene whose promoter lies within 5 kb of the target, so a profile may belong to the neighbour." },
  { id: "perturbation", term: "Perturbation", text: "What was done to the cells: the knock-down, knock-out or activation of one gene, or treatment with one drug." },
  { id: "perturb-seq", term: "Perturb-seq", text: "A pooled CRISPR screen read out by single-cell RNA sequencing: every cell reports which gene was perturbed and the expression of all its genes." },
  { id: "profile", term: "Profile", text: "The z-scores of all measured genes for one perturbation (a knock-down profile), or of one gene across all perturbations (its expression response)." },
  { id: "stability", term: "Stability (module)", text: "How well a module is found again when the map is divided with other settings; 1 means always the same genes, below 0.5 read it as a neighbourhood." },
  { id: "supporting", term: "Supporting datasets", text: "The datasets that show an effect on their own: |z| of 2 or more, with the sign of the combined effect." },
  { id: "upstream-downstream", term: "Upstream and downstream", text: "Upstream of a gene: the perturbations that change it. Downstream: the genes that change when it is perturbed." },
  { id: "z-score", term: "z-score", text: "The change in expression of a gene under a perturbation, in units of the variation among groups of control cells. Around 0: no change; beyond ±3: a clear change. Red is up, blue is down." },
];

const BY_ID = Object.fromEntries(GLOSSARY.map((entry) => [entry.id, entry]));

/** Text of a glossary entry, for a `title` tooltip ("" for an unknown id). */
export const glossaryText = (id) => BY_ID[id]?.text || "";
