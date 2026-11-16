import React, { useEffect, useMemo, useState } from "react";
import { connect } from "react-redux";
import { ButtonGroup } from "@oliasoft-open-source/react-ui-library";
import { FaChartBar, FaTable } from "react-icons/fa";
import styles from "../gene-regulation/gene-regulation-page.module.scss";
import { ModulePathNames } from "../../store/results/enums";
import VideoHelpPage from "../../components/video-help";
import helpVideo from "../../common/videos/3.webm";
import { ModuleIntro, Notice, Toolbar, uiStyles } from "../../components/ui";
import { LoadingPage } from "../../components/loading-page";
import NetworkGraphAlternatives from "../../components/NetworkGraphAlternatives";
import EnrichmentTable from "../../components/enrichment-table-new/index.jsx";
import { PlotHelp } from "../../components/plot-help";
import { NETWORK_SIZES } from "../../store/settings/gene-regulation-core-settings";
import { linkLabel, linkTableRows, nodeRole, parseNetwork, visibleNetwork } from "./network";

/**
 * Gene regulation network of one gene. One page for two routes:
 *   mode="single"  /gene-regulation, the dataset selected in the sidebar
 *   mode="multi"   /gene-regulation-enhanced, several datasets combined
 * Both send expandGeneEnhanced (see store/api runGeneRegulation*).
 */
const INTRO = {
  single: {
    title: "Gene regulation network",
    description:
      "The network around one gene in one Perturb-seq dataset: the perturbations that lower or raise its mRNA " +
      "(upstream), the genes that its own perturbation lowers or raises (downstream), perturbations whose " +
      "genome-wide profile resembles its own, and the links among these neighbours.",
  },
  multi: {
    title: "Gene regulation network across datasets",
    description:
      "The same network as Gene Regulation, built from several Perturb-seq datasets at once: every effect is the " +
      "weighted mean (or the median) over the datasets that measured it. A value missing in a dataset is left " +
      "out, not counted as zero.",
  },
};

const FEATURES = [
  "Upstream: perturbations that lower or raise the gene's mRNA",
  "Downstream: genes lowered or raised when the gene itself is perturbed",
  "Correlated perturbations: perturbations whose genome-wide profile resembles (or mirrors) the gene's",
  "Links among neighbours, kept when their sign agrees with the path through the gene",
  "Network size presets with |z| and |r| thresholds, applied when the network is built",
  "Display filters that apply at once: link types, nonspecific genes, minimum number of neighbours",
  "Cytoscape, Sigma.js and force-directed views; link table and network export (CSV, Excel, GraphML, Cytoscape)",
];

const TABLE_COLUMNS = [
  { accessorKey: "Link", header: "Link", size: 220, filterVariant: "select" },
  { accessorKey: "Evidence", header: "Evidence", size: 110, filterVariant: "select" },
  { accessorKey: "From", header: "From", size: 90, filterVariant: "autocomplete" },
  { accessorKey: "To", header: "To", size: 90, filterVariant: "autocomplete" },
  {
    accessorKey: "Value",
    header: "Value (z or r)",
    size: 90,
    filterVariant: "range-slider",
    muiFilterSliderProps: { size: "small", step: 0.01 },
  },
  { accessorKey: "From neighbours", header: "From: neighbours", size: 80, filterVariant: "range-slider" },
  { accessorKey: "To neighbours", header: "To: neighbours", size: 80, filterVariant: "range-slider" },
];

const sizeName = (params) => {
  if (!params) return "";
  const match = Object.values(NETWORK_SIZES).find(
    (size) =>
      size.topkUpstream === params.topk_upstream &&
      size.topkDownstream === params.topk_downstream &&
      size.maxNodes === params.max_nodes &&
      size.maxEdges === params.max_edges
  );
  return match ? `${match.label.toLowerCase()} network` : "custom size";
};

const sameList = (a = [], b = []) => a.length === b.length && a.every((value, i) => value === b[i]);

const GeneRegulationEnhancedPage = ({ mode = "multi", rawResult, isRunning, progressMessage, progressPercentage, settings, core }) => {
  const [selectedView, setSelectedView] = useState(0);
  const [introOpen, setIntroOpen] = useState(true);
  const intro = INTRO[mode] || INTRO.multi;

  useEffect(() => {
    const timer = setTimeout(() => setIntroOpen(false), 10000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (isRunning || rawResult) setIntroOpen(false);
  }, [isRunning, rawResult]);

  const network = useMemo(() => parseNetwork(rawResult), [rawResult]);
  const meta = network?.meta || {};
  const gene = meta.gene || network?.seed || settings?.selectedGene || "gene";

  // Display settings apply here, without a new request
  const visible = useMemo(() => {
    const shown = visibleNetwork(network, settings);
    if (!shown) return null;
    return {
      ...shown,
      nodes: shown.nodes.map((n) => ({ ...n, role: nodeRole(n, gene) })),
      edges: shown.edges.map((e) => ({ ...e, label: linkLabel(e, gene) })),
    };
  }, [network, settings, gene]);
  const tableRows = useMemo(() => linkTableRows(visible, gene), [visible, gene]);

  const datasetName = (id) => (core?.datasetList || []).find((d) => d.id === id)?.name || id;
  const experiments = meta.experiments || [];
  const datasetsText = experiments.length ? experiments.map(datasetName).join(", ") : "";
  const gainDatasets = experiments.filter((id) => meta.perturbationEffect?.[id] === "gain");
  const lossDatasets = experiments.filter((id) => meta.perturbationEffect?.[id] !== "gain");
  const params = meta.params;

  // The sidebar may already describe another network than the one shown
  const wantedExperiments =
    mode === "single" ? [core?.cellLine?.id].filter(Boolean) : settings?.selectedExperiments || [];
  const settingsDiffer =
    !!network &&
    experiments.length > 0 &&
    (String(settings?.selectedGene || "").toUpperCase() !== String(meta.requested || gene).toUpperCase() ||
      !sameList(wantedExperiments, experiments));

  const hiddenNodes = network && visible ? network.nodes.length - visible.nodes.length : 0;

  if (!network) {
    return (
      <div className={styles.mainView}>
        {isRunning ? (
          <LoadingPage progressMessage={progressMessage} progressPercentage={progressPercentage} />
        ) : (
          <div>
            <ModuleIntro
              title={intro.title}
              description={intro.description}
              features={FEATURES}
              expanded={introOpen}
              onChange={setIntroOpen}
            />
            {rawResult && (
              <Notice kind="danger" title="No network to show.">
                The result could not be read. Run the analysis again.
              </Notice>
            )}
            <Notice kind="info">
              {mode === "single"
                ? "Select a dataset and a gene in the sidebar, then press Build Gene Network."
                : "Add the datasets to combine and select a gene in the sidebar, then press Expand Gene Network."}
            </Notice>
            <VideoHelpPage videoFile={helpVideo} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.mainView}>
      <div className={`${styles.result} ${isRunning ? styles.resultBusy : ""}`} aria-busy={isRunning}>
        {isRunning && (
          <div className={styles.runningOverlay} role="status" data-testid="regulation-running">
            Building the network of {settings?.selectedGene || "the gene"}…
            <span>
              {progressMessage || "The network below is the previous result."}
              {Number.isFinite(progressPercentage) ? ` (${Math.round(progressPercentage)} %)` : ""}
            </span>
          </div>
        )}

        <header className={styles.resultHeader} data-testid="regulation-header">
          <h2>
            Network of {gene}
            {datasetsText ? ` in ${datasetsText}` : ""}
          </h2>
          <p>
            {visible.nodes.length} genes and {visible.edges.length} links shown
            {hiddenNodes > 0 ? ` (${hiddenNodes} genes hidden by the display filters)` : ""}
            {params ? ` · |z| > ${params.filter}, |r| > ${params.corrFilter}, ${sizeName(params)}` : ""}
            {experiments.length > 1
              ? ` · ${meta.combine === "median" ? "median" : "weighted mean"} over ${experiments.length} datasets`
              : ""}
          </p>
        </header>

        <div className={styles.notices}>
          {settingsDiffer && !isRunning && (
            <Notice kind="info">
              The sidebar now describes another gene or other datasets than this network. Run the analysis to
              update it.
            </Notice>
          )}
          {gainDatasets.length > 0 && (
            <Notice kind="warning" title="Activation screen.">
              {gainDatasets.map(datasetName).join(", ")} raised genes (CRISPRa or overexpression): "lowers" and
              "raises" describe what raising a gene does, the reverse of a knock-down.
              {lossDatasets.length > 0 &&
                " Combining it with loss-of-function datasets averages effects of opposite direction."}
            </Notice>
          )}
          {meta.truncated?.nodes > 0 && (
            <Notice kind="info">
              {meta.truncated.nodes} weaker neighbours were left out to keep the network readable (network size).
            </Notice>
          )}
        </div>

        <Toolbar className={styles.viewBar}>
          <ButtonGroup
            items={[
              { icon: <FaChartBar />, key: 0, label: "Network Graph" },
              { icon: <FaTable />, key: 1, label: "Link Table" },
            ]}
            onSelected={(key) => setSelectedView(key)}
            value={selectedView}
          />
          <span className={uiStyles.muted}>
            {visible.nodes.length} genes, {visible.edges.length} links
          </span>
          <PlotHelp kind="regulationNetwork" />
        </Toolbar>

        {selectedView === 0 && (
          <NetworkGraphAlternatives graph={visible} settings={settings} gene={gene} height={640} />
        )}
        {selectedView === 1 &&
          (tableRows.length > 0 ? (
            <EnrichmentTable data={tableRows} columns={TABLE_COLUMNS} exportName={`gene-regulation-${gene}`} />
          ) : (
            <Notice kind="warning">No links pass the current display settings.</Notice>
          ))}
        {selectedView === 0 && visible.edges.length === 0 && (
          <Notice kind="warning" className={styles.summary}>
            No links pass the current thresholds and display settings. Lower the |z| threshold or turn link types
            back on.
          </Notice>
        )}
      </div>
    </div>
  );
};

const mapStateToProps = ({ calcResults, settings }, { path, mode = "multi" }) => {
  const resultKey = ModulePathNames?.[path] || (mode === "single" ? "geneRegulationGraph" : "geneRegulationEnhancedGraph");
  const state = calcResults?.[resultKey] || {};
  return {
    rawResult: state.result ?? state.task_result ?? null,
    isRunning: !!state.running,
    progressMessage: state.progressMessage,
    progressPercentage: state.progressPercentage,
    settings: (mode === "single" ? settings?.geneRegulationCore : settings?.geneRegulationEnhanced) ?? {},
    core: settings?.core ?? {},
  };
};

const MainContainer = connect(mapStateToProps)(GeneRegulationEnhancedPage);
export { MainContainer as GeneRegulationEnhancedPage };
