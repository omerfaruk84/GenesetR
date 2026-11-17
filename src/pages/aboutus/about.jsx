import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../common/routes";
import styles from "./about.module.scss";
import { SERVER_ADDRESS } from "../../store/api/config";
import VideoHelpPage from "../../components/video-help";
import helpVideo0 from "../../common/videos/1.webm";
import helpVideo1 from "../../common/videos/2.webm";
import helpVideo2 from "../../common/videos/3.webm";
import helpVideo3 from "../../common/videos/4.webm";
import helpVideo4 from "../../common/videos/5.webm";
import helpVideo5 from "../../common/videos/6.webm";

// `label` is also the value of ?demo= (the "Watch a demo" links of the pages)
const HELP_TABS = [
  { label: "Correlation", video: helpVideo0 },
  { label: "Dimensionality reduction", video: helpVideo1 },
  { label: "Gene regulation", video: helpVideo2 },
  { label: "Heatmap", video: helpVideo3 },
  { label: "Path Explorer", video: helpVideo4 },
  { label: "Gene signature", video: helpVideo5 },
  { label: "API" },
];

const Em = ({ children }) => <strong className={styles.em}>{children}</strong>;

// Newest first. `body` is a paragraph, `items` a list of lines.
const UPDATES = [
  {
    date: "November 2026",
    title: "Many more datasets, and pages that combine them",
    items: [
      "Gene page: everything about one gene across all datasets, with a gene search in the top bar",
      "Integrated analysis: one answer from all knock-down datasets, with the number of datasets and cell types that support each effect and a false discovery rate",
      "Function atlas: maps of genes that act together, their modules, predicted functions with a measured confidence, and the knock-downs that move a pathway",
      "TF regulators, Genetic interactions (pairs of activated genes) and Project my signature (perturbations that mimic or reverse your own result)",
      "Drugs: the Tahoe-100M screen in 47 cell lines, a page per drug, and the knock-downs that mimic or reverse a drug",
      "More datasets, among them iPSC CRISPRi screens (HipSci, KOLF2.1J) and reprocessed genome-wide screens; z-scores corrected for technical variation in the combined analyses",
      "Cell cycle page rebuilt on phase calls of single cells for every dataset that has them",
      "A new heatmap for large matrices: find a gene, overview map, annotation tracks, enrichment of every cluster, SVG and PDF export",
      "Enrichment is computed by GeneSetR itself (Hallmark, Reactome, GO, CORUM) instead of being sent to Enrichr",
      "Share an analysis by its address or a short link, send a gene list to another page, keep gene lists in a workspace, export tables as CSV, TSV or Excel and charts as PNG, SVG or PDF",
      "Light and dark theme, menus organised by question, a guided tour and a \"How to read this\" help next to every result",
      "Warnings when a knock-down also lowers a second gene (for example a neighbouring gene that shares its promoter)",
      "Many fixes found in a review of the code",
    ],
  },
  {
    date: "January 2026",
    body: "Heatmap: a context menu (right click) with zoom, export and display options.",
  },
  {
    date: "December 2025",
    title: "GeneSetR v2",
    items: [
      "New whole-genome Perturb-seq datasets, and merged genome-wide datasets (intersection and union)",
      "New modules: Multi-dataset comparison, Gene regulation over several datasets, Cell cycle, Deregulated genes",
      "Upload your own datasets (CSV, TSV, TXT) for temporary analysis",
      "Programmatic access (API) for pipelines and scripts (see the API tab above)",
      "Many fixes, among them memory leaks of the heatmap",
    ],
  },
  {
    date: "2025-02-15",
    body: "We've made significant improvements to enhance your GeneSetR experience:",
    items: [
      "Fixed a severe bug that was causing memory leaks and freezing during heatmap plotting, ensuring smoother and more stable performance.",
      "Enhanced application responsiveness across different screen sizes for better accessibility on various devices.",
      "Improved user interface with comprehensive guidelines for each module, making navigation and usage more intuitive.",
    ],
  },
  { date: "2025-02-14", body: "A major bug leading to memory leak and crashes has been fixed." },
  { date: "2025-02-07", body: "We have added three new datasets to GeneSetR. And some small bugs are fixed." },
  { date: "2025-01-20", body: "5 more datasets are added to GeneSetR. Several bugs are fixed." },
  {
    date: "2025-01-14",
    body: "We have added several new datasets to GeneSetR. And several other ones will be coming very soon.",
  },
  {
    date: "2025-01-10",
    body: "Several bugs are fixed. Now, left settings menu can be scrolled independently from the main view.",
  },
  {
    date: "2024-11-25",
    body: "Now in gene signature module it is possible to search online gene signatures from the MSigDB, and add your own gene signature to our gene signature database.",
  },
  { date: "2024-11-14", body: "Genelist module is updated. Now it is easier to manage your gene lists." },
  {
    date: "2024-06-15",
    body: "We have updated Heat Map component. Now the texts are more readable, row names are more visible, and zooming is easier.",
  },
  {
    date: "2024-03-11",
    body: "We have done several improvements and fixed various bugs. For instance, now it is possible to perform Geneset Enrichment Analyses on the Gene-Regulation module too.",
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
          We are thrilled to introduce our latest addition to GeneSetR: <Em>the Expression Analyzer</Em> module. This
          powerful feature enables swift and comprehensive analysis of your datasets. With the Expression Analyzer
          module, you can effortlessly delve into various aspects of your selected gene of interest:
        </p>
        <ul>
          <li>Which genes are up or down regulated upon knockdown of the gene?</li>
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
    body: "We are thrilled to announce that GeneSetR version 1.0.0 is officially live! This marks a significant milestone in our journey to provide a comprehensive and user-friendly tool for Perturb-Seq data analysis.",
  },
];

const AboutPage = () => {
  const API_BASE_URL = SERVER_ADDRESS;
  const swaggerUrl = `${API_BASE_URL}/docs`;
  const redocUrl = `${API_BASE_URL}/redoc`;
  const openapiUrl = `${API_BASE_URL}/openapi.json`;

  // The open demo is in the address (?demo=Heatmap), so pages can link to it
  const [params, setParams] = useSearchParams();
  const found = HELP_TABS.findIndex((item) => item.label.toLowerCase() === String(params.get("demo") || "").toLowerCase());
  const selected = found >= 0 ? found : 0;
  const setSelected = (index) => {
    const next = new URLSearchParams(params);
    next.set("demo", HELP_TABS[index].label);
    setParams(next, { replace: true });
  };
  const tab = HELP_TABS[selected];

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <section className={styles.section}>
          <h1>Help</h1>
          <p className={styles.lead}>
            A short silent demonstration of the older modules. Every analysis page also has a "How to read this"
            button next to its result, and the start page offers a guided tour.
          </p>
          <div className={styles.tabs} role="tablist" aria-label="Help Section">
            {HELP_TABS.map((item, index) => (
              <button
                key={item.label}
                type="button"
                role="tab"
                aria-selected={index === selected}
                className={`${styles.tab} ${index === selected ? styles.tabActive : ""}`}
                onClick={() => setSelected(index)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab.video ? (
            <VideoHelpPage key={tab.label} videoFile={tab.video} />
          ) : (
            <div className={styles.card}>
              <h2>Programmatic API</h2>
              <p>
                GeneSetR exposes a REST API for programmatic access. Interactive documentation is available via Swagger
                UI and ReDoc.
              </p>
              <p>
                To request an API key, email <a href="mailto:omerfk@uio.no">omerfk@uio.no</a> and briefly describe your
                use case (endpoints needed, expected request volume, and whether it is academic or commercial).
              </p>
              <ul>
                <li>
                  <a href={swaggerUrl} target="_blank" rel="noreferrer">
                    Swagger UI
                  </a>
                </li>
                <li>
                  <a href={redocUrl} target="_blank" rel="noreferrer">
                    ReDoc
                  </a>
                </li>
                <li>
                  <a href={openapiUrl} target="_blank" rel="noreferrer">
                    OpenAPI JSON
                  </a>
                </li>
              </ul>
              <p>
                If API keys are enabled on the server, include <code>X-API-Key</code> in your requests.
              </p>
              <pre className={styles.codeBlock}>
                {`curl -H "X-API-Key: <your-key>" "${API_BASE_URL}/api/v1/datasets"`}
              </pre>
            </div>
          )}
        </section>

        <section className={styles.section}>
          <h1>Datasets</h1>
          <p className={styles.lead}>
            The list of datasets, with cell line, perturbation type, size, citation and licence, is on the{" "}
            <Link to={ROUTES.DATASETS}>Datasets page</Link>. It is generated from the same registry the analyses use,
            so it is always up to date.
          </p>
        </section>

        <section className={styles.section}>
          <h1>Updates</h1>
          <ol className={styles.timeline}>
            {UPDATES.map((update) => (
              <li key={update.date} className={styles.update}>
                <div className={styles.updateDate}>{update.date}</div>
                <div className={styles.updateBody}>
                  {update.title && <h3>{update.title}</h3>}
                  {update.body && <p>{update.body}</p>}
                  {update.items && (
                    <ul>
                      {update.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {update.content}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.section}>
          <h1>Contact us</h1>
          <div className={`${styles.card} ${styles.contact}`}>
            <p>
              We welcome your input and collaboration! If you encounter any issues, have suggestions for new datasets,
              innovative ideas, or are interested in contributing to the development of GeneSetR, please don't hesitate
              to <a href="mailto:omerfk@ibv.uio.no">reach out to us</a>. Your feedback and contributions are invaluable
              in helping us improve and grow GeneSetR.
            </p>
            <div className={styles.names}>
              Dr. Omer Kuzu
              <span>&amp;</span>
              Prof. Fahri Saatcioglu
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AboutPage;
