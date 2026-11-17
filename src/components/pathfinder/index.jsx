import { PlotHelp } from "../plot-help";
import React, { useRef, useState, useMemo } from "react";
import { connect } from "react-redux";
import * as echarts from "echarts/core";
import { ButtonGroup } from "@oliasoft-open-source/react-ui-library";
import { GraphChart } from "echarts/charts";
import { FaChartBar, FaTable } from "react-icons/fa";
import EnrichmentTable from "../../components/enrichment-table-new";
import { createGeneTooltipFormatter, formatGeneTooltip } from "../../utils/geneFunctionUtils";
import { effectLabel } from "../../utils/perturbationKind";
import {
  GridComponent,
  TooltipComponent,
  TitleComponent,
  DataZoomComponent,
  DatasetComponent,
  ToolboxComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import dagre from "dagre";
import styles from "./pathfinder.module.scss";
import { escapeHtml } from "../../utils/escapeHtml";
import { withErrorBoundary } from "../error-boundary";
import { ChartLegend, EmptyState, Notice, Toolbar } from "../ui";
import { NetworkExportButtons } from "../export-buttons";
import { useChartTheme, haloLabel, exportToolbox } from "../../utils/chartTheme";
import { networkColors } from "../NetworkGraphAlternatives/networkColors";
import { edgeStrength, filterNetwork, isSubmitted, nodeOpacity } from "./buildNetwork";
import { changedRequestSettings } from "../../store/settings/pathfinder-settings";

// Networks above this size are drawn with the circular layout; dagre is only
// computed for networks it will actually be used for.
const DAGRE_MAX_NODES = 30;
const DAGRE_RANK_SEPARATION = 200;

echarts.use([
  TitleComponent,
  TooltipComponent,
  GridComponent,
  GraphChart,
  CanvasRenderer,
  DataZoomComponent,
  DatasetComponent,
  ToolboxComponent,
]);

const formatZ = (value) => (value === null || value === undefined ? "n/a" : Number(value).toFixed(2));

// BioGRID annotations arrive as text with a small, fixed set of <b> labels
// and " # " separators. Everything is escaped and only that markup restored.
const formatAnnotation = (text) =>
  escapeHtml(text)
    .replace(/&lt;b&gt;/g, "<b>")
    .replace(/&lt;\/b&gt;/g, "</b>")
    .replaceAll(" # ", "<br />");

const wrapText = (text) => {
  // Break long annotation text into lines of at most 60 characters
  const plain = String(text ?? "").replace(/<\/?b>/g, "");
  let content = "";
  for (let i = 0; i < plain.length; i += 60) {
    content += escapeHtml(plain.substring(i, i + 60)) + "<br/>";
  }
  return content;
};

const perDataset = (values) =>
  values && Object.keys(values).length > 1
    ? Object.entries(values)
        .map(([ds, z]) => `${escapeHtml(ds)}: ${escapeHtml(formatZ(z))}`)
        .join("<br />")
    : "";

const columns = [
  { accessorKey: "Type", header: "Type", size: 60, filterVariant: "select" },
  { accessorKey: "From", header: "From", size: 75, filterVariant: "autocomplete" },
  { accessorKey: "To", header: "To", size: 75, filterVariant: "autocomplete" },
  {
    accessorKey: "z",
    header: "z",
    size: 60,
    filterVariant: "range-slider",
    muiFilterSliderProps: { size: "small", color: "primary", step: 0.1 },
  },
  { accessorKey: "Corr", header: "Profile corr.", size: 60 },
  { accessorKey: "Datasets", header: "Dataset(s)", size: 120 },
  {
    accessorKey: "Total NC",
    header: "Links of both genes",
    size: 60,
    filterVariant: "range-slider",
    muiFilterSliderProps: { size: "small", color: "primary" },
  },
];

const PathFinder = ({ pathFinderGraph, pathfinderSettings, coreSettings, selectedDataset }) => {
  // "Knockdown" or "Overexpression" in the node tooltips, read when one opens
  const effectLabelRef = useRef("Knockdown");
  effectLabelRef.current = effectLabel(selectedDataset);

  const [selectedView, setSelectedView] = useState(0);
  const chart = useChartTheme();
  // Edge and node colours of the current theme; the legend uses the same object
  const colors = useMemo(() => networkColors(chart.p), [chart.p]);

  const { options, tableRows, shownNodes, totalNodes, hiddenNonspecific, useDagre } = useMemo(() => {
    const empty = { options: {}, tableRows: [], shownNodes: 0, totalNodes: 0, hiddenNonspecific: 0, useDagre: false };
    if (!pathFinderGraph || !Array.isArray(pathFinderGraph.nodes) || pathFinderGraph.nodes.length === 0) {
      return empty;
    }
    const filtered = filterNetwork(pathFinderGraph, pathfinderSettings);

    let nodes = filtered.nodes.map((node) => ({
      id: node.id,
      // links refer to nodes by id (= name); the dataset's spelling is shown
      name: node.id,
      displayName: node.label || node.id,
      direction: node.direction,
      kd: node.kd,
      nonspecific: !!node.nonspecific,
    }));
    let edges = filtered.edges;

    // Links per gene
    const nodeCounts = {};
    edges.forEach(({ source, target }) => {
      nodeCounts[source] = (nodeCounts[source] || 0) + 1;
      nodeCounts[target] = (nodeCounts[target] || 0) + 1;
    });
    nodes.forEach((node) => {
      node.neighbours = nodeCounts[node.id] || 0;
    });

    const minNeighbours = Number(pathfinderSettings.minNeighbourCount) || 0;
    if (minNeighbours > 0) nodes = nodes.filter((node) => node.neighbours > minNeighbours);

    // Node limit: keep the genes with the most links
    const totalNodes = nodes.length;
    const maxNodes = pathfinderSettings.maxNodes || 1000;
    if (nodes.length > maxNodes) {
      nodes = [...nodes].sort((a, b) => b.neighbours - a.neighbours).slice(0, maxNodes);
    }
    const keptIds = new Set(nodes.map((node) => node.id));
    edges = edges.filter((edge) => keptIds.has(edge.source) && keptIds.has(edge.target));

    const maxCount = Math.max(2, ...nodes.map((node) => node.neighbours));
    const maxNodeSize = Number(pathfinderSettings.maxNodeSize) || 35;
    const showLabels = Number(pathfinderSettings.showLabels) || 0;
    nodes.forEach((node) => {
      node.symbolSize = node.neighbours
        ? 8 + ((maxNodeSize - 8) * (node.neighbours - 1)) / (maxCount - 1)
        : 8;
      // Labels stay fully opaque however faint the node is
      node.label = {
        show: node.neighbours > showLabels || isSubmitted(node),
        opacity: 1,
        color: colors.label,
      };
      node.itemStyle = {
        color: node.neighbours > 6 ? colors.hub : colors.node,
        opacity: nodeOpacity(node.kd),
        ...(node.nonspecific
          ? { borderType: "dashed", borderColor: colors.neutral, borderWidth: 2 }
          : {}),
      };
    });

    const links = edges.map((edge) => {
      if (edge.type === "Int") {
        return {
          source: edge.source,
          target: edge.target,
          id: edge.id,
          type: edge.type,
          symbol: ["none", "none"],
          lineStyle: { width: 1.5, opacity: 0.6, color: colors.interaction, type: "dashed", curveness: 0.5 },
          tooltip: {
            formatter:
              "<b>BioGRID interaction</b> " +
              escapeHtml(`${edge.source} – ${edge.target}`) +
              "<br />" +
              formatAnnotation(edge.info ?? "") +
              "<br />" +
              wrapText(edge.info2),
          },
        };
      }
      const strength = edgeStrength(edge.value);
      const values = perDataset(edge.values);
      return {
        source: edge.source,
        target: edge.target,
        id: edge.id,
        type: edge.type,
        value: edge.value,
        lineStyle: {
          width: strength.width,
          opacity: strength.opacity,
          color: edge.value < 0 ? colors.lower : edge.value > 0 ? colors.raise : colors.neutral,
          type: "solid",
          curveness: 0.4,
        },
        tooltip: {
          formatter:
            escapeHtml(`${edge.source} → ${edge.target}`) +
            "<br />" +
            `Knock-down of ${escapeHtml(edge.source)} ${edge.value < 0 ? "lowers" : "raises"} ${escapeHtml(edge.target)}: z = ${escapeHtml(formatZ(edge.value))}` +
            (values ? `<br />${values}` : "") +
            (edge.corr !== undefined && edge.corr !== null
              ? `<br />Correlation of the two knock-down profiles: ${escapeHtml(Number(edge.corr).toFixed(2))}`
              : ""),
        },
      };
    });

    const useDagre = pathfinderSettings.layout === "none" && nodes.length <= DAGRE_MAX_NODES;
    if (useDagre) {
      // Multigraph: an expression link and a BioGRID interaction may join the same genes
      const g = new dagre.graphlib.Graph({ multigraph: true });
      // wide enough apart that the names under the nodes of one row do not touch
      g.setGraph({ nodesep: 130, ranksep: DAGRE_RANK_SEPARATION });
      g.setDefaultEdgeLabel(() => ({}));
      nodes.forEach((node) => g.setNode(node.id, node));
      links.forEach((link, i) => g.setEdge(link.source, link.target, link, String(link.id ?? `${link.type}:${i}`)));
      // dagre writes the coordinates onto the node objects
      dagre.layout(g);
    }

    const tableRows = edges
      .map((edge) => ({
        Type: edge.type === "Int" ? "BioGRID interaction" : "Knock-down effect",
        From: edge.source,
        To: edge.target,
        z: edge.type === "Int" ? null : edge.value,
        Corr: edge.corr ?? null,
        Datasets:
          edge.type === "Int"
            ? "BioGRID"
            : Object.entries(edge.values || {})
                .map(([ds, z]) => (Object.keys(edge.values).length > 1 ? `${ds} (${formatZ(z)})` : ds))
                .join(", "),
        "Total NC": (nodeCounts[edge.source] || 0) + (nodeCounts[edge.target] || 0),
      }))
      .sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0));

    const options = {
      tooltip: {
        extraCssText: "width:auto; white-space:pre-wrap; max-width: 400px; line-height: 1.4;",
        confine: true,
        textStyle: { fontSize: 13, lineHeight: 1.4 },
        formatter: createGeneTooltipFormatter({
          parseData: (params) => ({
            geneSymbol: params.data.displayName || params.data.name,
            knockdown: params.data.kd,
            effectLabel: effectLabelRef.current,
            neighbourCount: params.data.neighbours,
            nonspecific: params.data.nonspecific,
          }),
          renderTooltip: (symbol, info, parsed, state) => {
            if (state === "loading") return escapeHtml(symbol);
            return (
              formatGeneTooltip(symbol, info, parsed) +
              (parsed.nonspecific
                ? "<br /><i>Nonspecific in this dataset: broad knock-down effect or responds to many knock-downs.</i>"
                : "")
            );
          },
        }),
      },
      toolbox: exportToolbox(chart.p, "genesetr-path-network"),
      series: [
        {
          type: "graph",
          autoCurveness: true,
          circular: { rotateLabel: true },
          layout: useDagre ? "none" : pathfinderSettings.layout === "none" ? "circular" : pathfinderSettings.layout,
          // room for the curved links and the names at the edges of the frame
          left: 70,
          right: 110,
          top: 50,
          bottom: 50,
          data: nodes,
          links,
          edgeSymbol: ["circle", "arrow"],
          edgeSymbolSize: [3, 9],
          label: haloLabel(chart.p, {
            show: true,
            // in the layered layout the genes of one row sit side by side:
            // their names go under the nodes
            position: useDagre ? "bottom" : "right",
            distance: 4,
            formatter: (params) => params.data.displayName || params.data.name,
            fontSize: 12,
            fontWeight: 600,
          }),
          labelLayout: { hideOverlap: true, moveOverlap: "shiftX" },
          emphasis: {
            focus: "adjacency",
            blurScope: "global",
            label: { show: true },
            lineStyle: { width: 4 },
          },
          itemStyle: {
            color: colors.node,
            borderColor: colors.nodeBorder,
            borderWidth: 1.5,
          },
          lineStyle: { width: 2 },
          roam: true,
          force: { repulsion: pathfinderSettings.repulsion, friction: 0.05 },
        },
      ],
    };
    return { options, tableRows, shownNodes: nodes.length, totalNodes, hiddenNonspecific: filtered.hiddenNonspecific, useDagre };
  }, [pathFinderGraph, pathfinderSettings, chart.p, colors]);

  // Request settings that differ from the ones that produced this result
  const changed = useMemo(
    () => changedRequestSettings(pathFinderGraph?.params, coreSettings, pathfinderSettings),
    [pathFinderGraph, coreSettings, pathfinderSettings]
  );

  // Dataset names instead of ids in the messages of the API ("K562gwps: ...")
  const nameOf = (id) => (coreSettings?.datasetList || []).find((d) => d?.id === id)?.name || id;
  const notes = (Array.isArray(pathFinderGraph?.notes) ? pathFinderGraph.notes : []).map((note) =>
    String(note).replace(/^([A-Za-z0-9_.+-]+):/, (match, id) => `${nameOf(id)}:`)
  );
  const errors = pathFinderGraph?.errors && typeof pathFinderGraph.errors === "object" ? Object.entries(pathFinderGraph.errors) : [];
  const missing = pathFinderGraph?.missing || {};
  const datasets = pathFinderGraph?.params?.datasets || Object.keys(missing);
  const nothingPerturbed =
    datasets.length > 0 &&
    datasets.every((ds) => missing[ds] && missing[ds].length > 0) &&
    (pathFinderGraph?.nodes || []).length === 0 &&
    notes.some((note) => note.includes("none of the genes"));
  const someMissing = Object.values(missing).some((genes) => genes.length > 0);
  const hasChart = options.series && options.series[0]?.data?.length > 0;

  let emptyHint = "Try a lower z cutoff or depth 2.";
  if (nothingPerturbed) {
    emptyHint = "None of the genes of the first list is perturbed in the selected dataset(s). Choose another dataset or other starting genes.";
  } else if (someMissing) {
    emptyHint = "Some genes of the first list are not perturbed in the selected dataset(s) (see above). Try other genes, another dataset, a lower z cutoff or depth 2.";
  } else if (hiddenNonspecific > 0) {
    emptyHint = "Switch off \"Hide nonspecific intermediates\", or try a lower z cutoff or depth 2.";
  }

  return (
    <>
      {changed.length > 0 && (
        <Notice kind="info">
          Settings changed ({changed.join(", ")}) - run again to update the network.
        </Notice>
      )}
      {errors.map(([ds, message]) => (
        <Notice kind="warning" key={`error-${ds}`} title={`${nameOf(ds)}:`}>
          {String(message)}
        </Notice>
      ))}
      {notes.map((note) => (
        <Notice kind="warning" key={note}>
          {note}
        </Notice>
      ))}

      <Toolbar style={{ marginBottom: 10 }}>
        <ButtonGroup
          items={[
            { icon: <FaChartBar />, key: 0, label: "Network" },
            { icon: <FaTable />, key: 1, label: "Link Table" },
          ]}
          onSelected={(key) => setSelectedView(key)}
          value={selectedView}
        />
        <PlotHelp kind="pathNetwork" />
        {hasChart && (
          <NetworkExportButtons
            network={() => ({ nodes: options.series[0].data, links: options.series[0].links })}
            filename="genesetr-path-network"
            style={{ marginLeft: "auto" }}
          />
        )}
      </Toolbar>

      {selectedView === 1 && <EnrichmentTable data={tableRows} columns={columns} />}

      {totalNodes > shownNodes && (
        <Notice kind="warning">
          The network has {totalNodes} genes. Only the {shownNodes} genes with the most links are shown.
        </Notice>
      )}

      {selectedView === 0 && hasChart && (
        <>
          {pathfinderSettings.layout === "none" && !useDagre && (
            <Notice kind="info">
              The hierarchical layout cannot be applied to a network of this size; a circular layout is shown instead.
            </Notice>
          )}
          <ChartLegend
            label="Network legend"
            items={[
              { label: "Knock-down raises expression", color: colors.raise, line: "solid" },
              { label: "Knock-down lowers expression", color: colors.lower, line: "solid" },
              ...(pathfinderSettings.BioGridData === false || String(pathfinderSettings.BioGridData).toLowerCase() === "false"
                ? []
                : [{ label: "BioGRID interaction", color: colors.interaction, line: "dashed" }]),
              { label: "Hub (more than 6 links)", color: colors.hub },
              { label: "Other gene", color: colors.node },
              { label: "Nonspecific gene (dashed outline)", color: colors.neutral, line: "dashed" },
            ]}
            note="Thicker, darker links have stronger effects; fainter nodes a weaker knock-down of their own gene"
          />
          <div className={styles.chartFrame}>
            <ReactEChartsCore
              echarts={echarts}
              theme={chart.theme}
              option={options}
              style={{ height: "100%", width: "100%" }}
              notMerge={true}
              lazyUpdate={true}
            />
          </div>
        </>
      )}

      {selectedView === 0 && !hasChart && (
        <div className={styles.chartFrame}>
          <EmptyState
            title={nothingPerturbed ? "None of the starting genes is perturbed in this dataset" : "No links were identified among the submitted genes"}
            hint={emptyHint}
          />
        </div>
      )}
    </>
  );
};

const mapStateToProps = ({ settings, calcResults }) => ({
  pathFinderGraph: calcResults?.pathFinderGraph?.result ?? null,
  pathfinderSettings: settings?.pathfinder ?? {},
  coreSettings: settings?.core ?? {},
  selectedDataset: settings?.core?.cellLine,
});

const ConnectedPathFinder = connect(mapStateToProps)(PathFinder);

const MainContainer = withErrorBoundary(ConnectedPathFinder, {
  label: "Path Explorer network",
  resetKeys: (props) => [props.pathFinderGraph],
});

export { MainContainer as PathFinder };
