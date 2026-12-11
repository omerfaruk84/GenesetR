import React from "react";
import styles from "./about.module.scss";

const Em = ({ children }) => <strong className={styles.em}>{children}</strong>;

// Newest first. `body` is a paragraph, `items` a list of lines.
const UPDATES = [
  {
    date: "2026-12-11",
    title: "Find a gene in a result table",
    items: [
      "Long tables of genes and gene sets have a search box: type a gene to find its row without paging through the table. Rows keep their rank, and the page buttons count the matching rows",
      "In the integrated analysis, the tables of genes, partners, context-specific effects and TF overexpression; the pathway tables (search by gene set, or by a gene among the leading genes); the In silico screen and the pathway tables of the Function atlas; and the members of an atlas module",
    ],
  },
  {
    date: "2026-12-06",
    title: "Longer result tables, tidier dataset choices",
    items: [
      "Integrated analysis and In silico screen: every table holds up to 200 rows with page buttons underneath; “Rows per page” sets how many are shown at once, and “Send to” and enrichment take the whole table",
      "Datasets are chosen from a list instead of a row of buttons: one searchable list with check boxes in Cell cycle (compare datasets) and Project my signature, a drop-down list in the gene page, the drug page and the predicted effects",
      "The arrow of folded explanations (“How the columns are calculated”) shows again",
    ],
  },
  {
    date: "2026-12-02",
    title: "Reprocessed datasets and sharper maps",
    items: [
      "All datasets processed from raw counts were processed again with a correction for rarely detected genes, whose increases were called too often; knock-downs of the targeted genes now stand out more clearly",
      "Maps of knock-downs use the z-scores corrected for technical variation, which puts members of the same complex or pathway closer together",
      "Function atlas maps are laid out with t-SNE, which keeps the neighbours of each gene better than the earlier layout",
      "The merged genome-wide tables (“Genome-wide screens merged: shared genes / all genes”) are gone: the Integrated analysis combines all knock-down datasets and does it better",
    ],
  },
  {
    date: "2026-11-28",
    title: "GeneSetR v3: a clearer site",
    items: [
      "Start page with the size of the collection, finished results to open and worked examples",
      "Methods and glossary page: how the z-scores, the combined values and the predictions are made, and what the terms mean",
      "Help rewritten: a guide to every page, worked examples, and questions and answers",
      "Gene page: a section menu, the gene at a glance with a chart, and more links to other resources",
      "Datasets: cells, median knock-down and how each dataset was processed on its card",
      "Module pages: an example result before the first run, and more room for the result after it",
      "A guided tour of every page (“Show me how” next to the title) replaces the 2023 demo videos",
      "Function atlas: module names on the map and export of the map",
      "One look for buttons, tabs, sizes and focus marks in both themes",
    ],
  },
  {
    date: "2026-11-17",
    title: "Many more datasets, and pages that combine them",
    items: [
      "Gene page: everything about one gene across all datasets, with a gene search in the top bar",
      "Integrated analysis: one answer from all knock-down datasets, with the number of datasets and cell types that support each effect and a false discovery rate",
      "Function atlas: maps of genes that act together, their modules, predicted functions with a measured confidence, and the knock-downs that move a pathway",
      "TF regulators, Genetic interactions (pairs of activated genes) and Project my signature (perturbations that mimic or reverse your own result)",
      "Drugs: the Tahoe-100M screen of small molecules in cancer cell lines, a page per drug, and the knock-downs that mimic or reverse a drug",
      "More datasets, among them iPSC CRISPRi screens (HipSci, KOLF2.1J) and reprocessed genome-wide screens; z-scores corrected for technical variation in the combined analyses",
      "Cell cycle page rebuilt on phase calls of single cells for every dataset that has them",
      "A new heatmap for large matrices: find a gene, overview map, annotation tracks, enrichment of every cluster, SVG and PDF export",
      "Enrichment is computed by GeneSetR itself (Hallmark, Reactome, GO, CORUM) instead of being sent to Enrichr",
      "Share an analysis by its address or a short link, send a gene list to another page, keep gene lists in a workspace, export tables as CSV, TSV or Excel and charts as PNG, SVG or PDF",
      "Light and dark theme, menus organised by question, a guided tour and a \"How to read this\" help next to the main charts",
      "Warnings when a knock-down also lowers a second gene (for example a neighbouring gene that shares its promoter)",
      "Many fixes found in a review of the code",
    ],
  },
  {
    date: "2026-01",
    body: "Heatmap: a context menu (right click) with zoom, export and display options.",
  },
  {
    date: "2025-12",
    title: "GeneSetR v2",
    items: [
      "New whole-genome Perturb-seq datasets, and merged genome-wide datasets (intersection and union)",
      "New modules: Multi-dataset comparison, Gene regulation over several datasets, Cell cycle, Deregulated genes",
      "Upload your own datasets (CSV, TSV, TXT) for temporary analysis",
      "Programmatic access (API) for pipelines and scripts (see the API section)",
      "Many fixes, among them memory leaks of the heatmap",
    ],
  },
  {
    date: "2025-02-15",
    body: "Fixes and improvements:",
    items: [
      "Fixed a severe bug that was causing memory leaks and freezing during heatmap plotting, ensuring smoother and more stable performance.",
      "Enhanced application responsiveness across different screen sizes for better accessibility on various devices.",
      "Improved user interface with comprehensive guidelines for each module, making navigation and usage more intuitive.",
    ],
  },
  { date: "2025-02-14", body: "A major bug leading to memory leak and crashes has been fixed." },
  { date: "2025-02-07", body: "Three new datasets added; small fixes." },
  { date: "2025-01-20", body: "Five more datasets added; several fixes." },
  {
    date: "2025-01-14",
    body: "Several new datasets added.",
  },
  {
    date: "2025-01-10",
    body: "Several bugs are fixed. Now, left settings menu can be scrolled independently from the main view.",
  },
  {
    date: "2024-11-25",
    body: "Now in gene signature module it is possible to search online gene signatures from the MSigDB, and add your own gene signature to our gene signature database.",
  },
  { date: "2024-11-14", body: "Gene lists: easier to manage." },
  {
    date: "2024-06-15",
    body: "Heatmap: more readable texts and row names, easier zooming.",
  },
  {
    date: "2024-03-11",
    body: "We have done several improvements and fixed various bugs. Gene-set enrichment is now also available in Gene regulation.",
  },
  {
    date: "2024-01-23",
    body: "We're pleased to introduce a new update to our GeneSetR application, including a module for comparing gene lists. This new feature allows users to identify intersections and perform geneset enrichment analyses on these overlaps with greater ease. Additionally, we've made several improvements to enhance the user experience, including the ability to generate gene lists from analysis results across different modules. This update aims to provide a more streamlined and efficient workflow for our users.",
  },
  {
    date: "2024-01-16",
    content: (
      <>
        <p>
          New module: <Em>Expression analyzer</Em>. It answers, for one gene:
        </p>
        <ul>
          <li>Which genes are up or down regulated upon knock-down of the gene?</li>
          <li>Which perturbations show similar effects to perturbation of the gene?</li>
          <li>Perturbation of which genes up or down regulate the gene of interest?</li>
          <li>
            Expression of which genes show similar pattern to the expression of the gene of interest upon perturbation
            of genome?
          </li>
        </ul>
        <p>
          <Em>Using TFAtlas dataset:</Em>
        </p>
        <ul>
          <li>Which transcription factors regulate the expression of the gene of interest?</li>
          <li>What are the downstream targets of a selected transcription factor?</li>
        </ul>
        <p>
          <Em>You can perform even more interesting analyses!</Em> For instance, you can assess correlation of
          perturbations by limiting correlation analyses to a subset of genes. This would answer the question of which
          perturbations lead to similar response in terms of a pathway or process of interest.
        </p>
      </>
    ),
  },
  {
    date: "2024-01-05",
    body: "Fixed several bugs:",
    items: [
      "The copy function in geneset enrichment analyses was not working on certain browsers.",
      "Enrichment results were not getting updated in heatmap, when a new cluster was selected.",
      "Heatmap width was not set properly, when number of genes were low.",
    ],
  },
  {
    date: "2023-10-15",
    body: "Added data from Transcription factor atlas. This dataset contains data from the recently published study of Joung et al. where they overexpressed almost all annotated human TF splice isoforms (more than 3,500) in human embryonic stem cells and performed single cell RNA-Sequencing. Using this dataset, you can identify transcription factors that regulate your gene of interest or genes that are regulated by your gene of interest. You can cluster your gene list based on this dataset which would lead to a clustering based on regulation of your genes through transcription factor initiated signaling.",
  },
  {
    date: "2023-09-25",
    body: "GeneSetR 1.0.0 released.",
  },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2025-02-15" -> "15 February 2025", "2025-12" -> "December 2025" */
export const formatUpdateDate = (date) => {
  const [year, month, day] = String(date).split("-").map(Number);
  if (!year || !month) return String(date);
  return `${day ? `${day} ` : ""}${MONTHS[month - 1]} ${year}`;
};

export { UPDATES };
