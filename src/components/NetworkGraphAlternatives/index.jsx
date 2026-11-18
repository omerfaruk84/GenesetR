// NetworkGraphAlternatives.jsx
// Renderers of the gene regulation network (Cytoscape, Sigma.js, force graphs).
// The page decides what is shown (pages/gene-regulation-enhanced/network.js):
// nodes carry `seed`, `category`, `role` (plain text), `neighbourCount`, `kd`;
// edges carry `Type2` ("Exp" | "Corr"), `value` and `label` (plain text).

import React, { useMemo, useState, useEffect, useRef, useCallback } from "react";
import ForceGraph2D from "react-force-graph-2d";
import { getGeneInfo } from "../../utils/geneFunctionUtils";
import { escapeHtml } from "../../utils/escapeHtml";
import { ErrorBoundary } from "../error-boundary";
import { ChartLegend, Toolbar } from "../ui";
import { usePalette } from "../../utils/theme";
import { networkColors } from "./networkColors";
import { NetworkExportButtons } from "../export-buttons";
import CytoscapeComponentLib from "react-cytoscapejs";
import {
  SigmaContainer,
  ControlsContainer,
  ZoomControl,
  FullScreenControl,
  useSigma,
} from "@react-sigma/core";
import "@react-sigma/core/lib/style.css";
import Graph from "graphology";
import forceAtlas2 from "graphology-layout-forceatlas2";
import circular from "graphology-layout/circular";
import randomLayout from "graphology-layout/random";
import noverlap from "graphology-layout-noverlap";
import SigmaLib from "sigma";

// The 3-D renderer brings three.js (about 1 MB): loaded when it is picked.
const ForceGraph3D = React.lazy(() => import("react-force-graph-3d"));

// Renderer libraries. Grid and radial layouts of the Sigma view are computed
// here (graphology-layout only has circular, random, circlepack and rotation).
const CytoscapeComponent = CytoscapeComponentLib;
const GraphClass = Graph;
const DirectSigma = SigmaLib;

// ------------------ Shared utilities ------------------
const EDGE_WIDTHS = { Exp: 1.6, Corr: 1.1 };

/**
 * Everything the renderers draw with, for one theme: node colours by group,
 * edge colours by class, label and background colours. Built from the palette
 * in the main component and handed to every renderer, so a theme switch
 * redraws them and the legend always shows the colours on screen.
 */
function graphLook(p) {
  const c = networkColors(p);
  return {
    mode: p.mode,
    categories: {
      0: c.upstreamPositive, // upstream: its perturbation lowers the gene
      1: c.upstreamNegative, // upstream: its perturbation raises the gene
      2: c.downstreamPositive, // downstream: lowered by the gene's perturbation
      3: c.downstreamNegative, // downstream: raised by the gene's perturbation
      4: c.correlation, // correlated perturbation
      default: c.neutral,
    },
    // the gene of interest: a colour no group uses, with a ring in the text colour
    seed: c.hub,
    seedBorder: c.label,
    // expression links by sign (red raises, blue lowers), correlations violet
    edges: { raise: c.raise, lower: c.lower, Exp: c.neutral, Corr: c.correlation },
    label: p.text,
    halo: p.bg,
    background: p.bg,
    surface: p.surface,
    border: p.borderStrong,
    hover: p.link,
    hoverSoft: p.mode === "dark" ? "rgba(122, 184, 255, 0.25)" : "rgba(21, 101, 192, 0.18)",
  };
}

// Chrome of the graphs (controls, tooltips, cards): CSS tokens, so it follows
// the theme without code. The controls of a renderer sit in a toolbar above the
// graph (ControlBar), never over the nodes.
const ControlBar = ({ children }) => <Toolbar style={{ marginBottom: 8 }}>{children}</Toolbar>;
const controlLabelStyle = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12,
  fontWeight: 600,
  color: "var(--gs-muted)",
};
const checkLabelStyle = {
  display: "flex",
  alignItems: "center",
  gap: 5,
  fontSize: 12,
  color: "var(--gs-text)",
};
const selectStyle = {
  height: 28,
  padding: "0 6px",
  border: "1px solid var(--gs-border-strong)",
  borderRadius: 6,
  background: "var(--gs-surface)",
  color: "var(--gs-text)",
  fontFamily: "inherit",
  fontSize: 12.5,
};
const canvasFrame = (look, height) => ({
  position: "relative",
  width: "100%",
  height,
  border: "1px solid var(--gs-border)",
  borderRadius: 8,
  background: look.background,
  overflow: "hidden",
});
const TOOLTIP_CSS = `
  position: fixed;
  background: var(--gs-surface);
  color: var(--gs-text);
  border: 1px solid var(--gs-border-strong);
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  pointer-events: none;
  z-index: 9999;
  display: none;
  max-width: 350px;
  line-height: 1.4;
  box-shadow: var(--gs-shadow-pop);
`;
const fallbackStyle = (height) => ({
  width: "100%",
  height,
  border: "2px dashed var(--gs-border-strong)",
  borderRadius: 8,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  color: "var(--gs-muted)",
});

// Nodes and links as the renderers need them (ids as strings, no self-links).
function prepareGraph(graph) {
  if (!graph) return { nodes: [], edges: [] };
  const nodes = (graph.nodes || []).map((n) => ({ ...n, id: String(n.id) }));
  const ids = new Set(nodes.map((n) => n.id));
  const edges = (graph.edges || [])
    .map((e) => ({
      ...e,
      source: String(e.source ?? e.From),
      target: String(e.target ?? e.To),
      value: Number(e.value ?? 0),
      Type2: e.Type2 === "Corr" ? "Corr" : "Exp",
      Type: e.Type || "",
      id: e.id || `${e.source ?? e.From}+${e.Type2 || "Exp"}+${e.target ?? e.To}`,
    }))
    .filter((e) => e.source !== e.target && Number.isFinite(e.value) && ids.has(e.source) && ids.has(e.target));
  return { nodes, edges };
}

function degreeMap(nodes, edges) {
  const deg = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  edges.forEach((e) => {
    if (deg[e.source] != null) deg[e.source] += 1;
    if (deg[e.target] != null) deg[e.target] += 1;
  });
  return deg;
}

function nodeColor(n, look) {
  if (n?.seed) return look.seed;
  const cat = n?.category;
  return look.categories[cat ?? "default"] || look.categories.default;
}

function edgeColor(e, look) {
  if (e.Type2 === "Corr") return look.edges.Corr;
  const value = Number(e.value);
  if (!Number.isFinite(value) || value === 0) return look.edges.Exp;
  return value > 0 ? look.edges.raise : look.edges.lower;
}

/** Node and edge colours of a built graphology graph for `look`; positions stay. */
function recolourGraph(graph, look) {
  graph.forEachNode((id, attrs) => {
    const color = nodeColor(attrs, look);
    if (attrs.color !== color) graph.setNodeAttribute(id, "color", color);
  });
  graph.forEachEdge((id, attrs) => {
    const color = edgeColor(attrs, look);
    if (attrs.color !== color) graph.setEdgeAttribute(id, "color", color);
  });
}

function edgeWidth(e) {
  return EDGE_WIDTHS[e.Type2] || EDGE_WIDTHS.Exp;
}

// Largest degree in the graph. Computed once per graph and passed to nodeSize
// (it used to be recomputed for every node on every style pass / frame).
function maxDegreeOf(deg) {
  let max = 0;
  for (const key in deg) {
    if (deg[key] > max) max = deg[key];
  }
  return max;
}

function nodeSize(n, deg, settings, maxDegree) {
  const baseSize = 8;
  const degree = deg[n.id] || 0;
  const neighbourCount = n.neighbourCount || 0;
  
  if (settings?.nodeStyle === "degree") {
    return baseSize + Math.min(12, degree * 1.5);
  } else if (settings?.nodeStyle === "knockdown" && n.kd !== undefined) {
    return baseSize + Math.abs(n.kd) * 4;
  } else if (settings?.nodeStyle === "neighbourCount") {
    // Use neighbor count for sizing, similar to original module
    const minSize = 6;
    const maxSize = 30;
    const minNeighbours = 1;
    const maxNeighbours = Math.max(
      10,
      Number.isFinite(maxDegree) ? maxDegree : maxDegreeOf(deg)
    );
    const sizeRange = maxSize - minSize;
    const neighbourRange = maxNeighbours - minNeighbours;

    if (neighbourRange > 0) {
      const normalizedCount = (neighbourCount - minNeighbours) / neighbourRange;
      return Math.max(3, minSize + normalizedCount * sizeRange);
    }
    return baseSize + Math.min(6, neighbourCount);
  }
  return baseSize + Math.min(6, degree);
}

// Stable, cheap signature of a node set: changes whenever the genes change,
// not only when their number does.
function nodeSignature(nodes) {
  let hash = 0;
  for (const n of nodes) {
    const id = String(n.id);
    for (let i = 0; i < id.length; i++) {
      hash = (hash * 31 + id.charCodeAt(i)) | 0;
    }
    hash = (hash * 31 + 124) | 0;
  }
  return `${nodes.length}:${hash}`;
}

// ------------------ Main exported component ------------------
export default function NetworkGraphAlternatives({
  graph,
  settings,
  gene = "gene",
  height = 640,
  initialRenderer = "Cytoscape",
}) {
  const [renderer, setRenderer] = useState(initialRenderer);
  const palette = usePalette();
  const look = useMemo(() => graphLook(palette), [palette]);
  const { nodes, edges } = useMemo(() => prepareGraph(graph), [graph]);
  const deg = useMemo(() => degreeMap(nodes, edges), [nodes, edges]);

  // Lookups shared by all renderers (avoid O(n) searches per node per frame)
  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const maxDegree = useMemo(() => maxDegreeOf(deg), [deg]);

  const common = { nodes, edges, deg, height, settings, nodeById, maxDegree, look };

  return (
    <div style={{ display: "grid", gridTemplateRows: "auto 1fr", gap: 8 }}>
      <div>
        <Toolbar style={{ marginBottom: 8, justifyContent: "space-between" }}>
          <Header renderer={renderer} setRenderer={setRenderer} />
          <NetworkExportButtons
            network={() => ({ nodes, edges })}
            filename={`genesetr-gene-regulation-${gene}`}
          />
        </Toolbar>
        <ChartLegend
          label="Network legend"
          items={[
            { label: `${gene} (gene of interest)`, color: look.seed },
            { label: `Upstream: lowers ${gene}`, color: look.categories[0] },
            { label: `Upstream: raises ${gene}`, color: look.categories[1] },
            { label: `Downstream: lowered by ${gene}`, color: look.categories[2] },
            { label: `Downstream: raised by ${gene}`, color: look.categories[3] },
            { label: "Correlated perturbation", color: look.categories[4] },
            { label: "Link: raises", color: look.edges.raise, line: "solid" },
            { label: "Link: lowers", color: look.edges.lower, line: "solid" },
            { label: "Link: correlated profiles", color: look.edges.Corr, line: "dashed" },
          ]}
        />
      </div>
      {/* The graph is `height` tall; the renderer's controls come on top of that */}
      <div style={{ minHeight: height }}>
        {/* A failing renderer must not blank the page: the user can pick another one. */}
        <ErrorBoundary label={`${renderer} network view`} resetKeys={[renderer, graph]}>
          {renderer === "Cytoscape" &&
            (CytoscapeComponent ? (
              <CytoscapeRenderer {...common} />
            ) : (
              <CytoscapeFallback {...common} />
            ))}
          {renderer === "Sigma" &&
            (SigmaContainer ? (
              <SigmaRenderer {...common} />
            ) : DirectSigma ? (
              <DirectSigmaRenderer {...common} />
            ) : (
              <SigmaFallback {...common} />
            ))}
          {renderer === "ForceGraph2D" && <ForceGraph2DRenderer {...common} />}
          {renderer === "ForceGraph3D" && (
            <React.Suspense
              fallback={<div style={{ padding: 16, color: "var(--gs-muted)" }}>Loading the 3-D view...</div>}
            >
              <ForceGraph3DRenderer {...common} />
            </React.Suspense>
          )}
        </ErrorBoundary>
      </div>
    </div>
  );
}

function Header({ renderer, setRenderer }) {
  const renderers = [
    {
      value: "Cytoscape",
      label: `Cytoscape${CytoscapeComponent ? "" : " (not installed)"}`,
      available: !!CytoscapeComponent,
    },
    {
      value: "Sigma",
      label: `Sigma.js${SigmaContainer ? "" : " (not installed)"}`,
      available: !!SigmaContainer,
    },
    {
      value: "ForceGraph2D",
      label: "ForceGraph 2D",
      available: true,
    },
    {
      value: "ForceGraph3D",
      label: "ForceGraph 3D",
      available: true,
    },
  ];

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--gs-text)" }}>
      <label htmlFor="network-renderer" style={{ fontSize: 13, fontWeight: 600 }}>
        Renderer
      </label>
      <select
        id="network-renderer"
        value={renderer}
        onChange={(e) => setRenderer(e.target.value)}
        style={selectStyle}
      >
        {renderers.map((r) => (
          <option key={r.value} value={r.value} disabled={!r.available}>
            {r.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ------------------ Cytoscape renderer (stable layout + rich tooltips) ------------------
function CytoscapeRenderer({ nodes, edges, deg, height, settings, nodeById, maxDegree, look }) {
  const [layoutName, setLayoutName] = useState(settings?.cyLayout || "cose");
  const [colorMode, setColorMode] = useState(
    settings?.cyColorMode ||
      (settings?.nodeStyle === "degree" ? "degree" : "category")
  );
  const [showLabels, setShowLabels] = useState(settings?.cyShowLabels ?? true);
  const cyRef = useRef(null);

  const elements = useMemo(() => {
    const cyNodes = nodes.map((n) => ({
      data: {
        id: n.id,
        label: n.id,
        category: n.category,
        role: n.role || "",
        kd: n.kd,
        degree: n.neighbourCount ?? deg[n.id] ?? 0,
      },
    }));
    const cyEdges = edges.map((e) => ({
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label || "",
        Type2: e.Type2,
        Type: e.Type,
        value: e.value,
      },
    }));
    return [...cyNodes, ...cyEdges];
  }, [nodes, edges, deg]);

  const degreeStats = useMemo(() => {
    const vals = nodes.map((n) => deg[n.id] || 0);
    return {
      min: vals.length ? Math.min(...vals) : 0,
      max: vals.length ? Math.max(...vals) : 0,
    };
  }, [nodes, deg]);

  const kdStats = useMemo(() => {
    const vals = nodes
      .map((n) =>
        Number.isFinite(n.kd)
          ? n.kd
          : typeof n.kd === "string"
          ? Number.parseFloat(n.kd)
          : undefined
      )
      .filter((v) => Number.isFinite(v));
    return {
      min: vals.length ? Math.min(...vals) : -1,
      max: vals.length ? Math.max(...vals) : 1,
    };
  }, [nodes]);

  // Networks with many nodes get a wider layout. The view is then zoomed out
  // to fit, so circles and labels are drawn larger to stay legible.
  const crowded = nodes.length > 120;
  const crowdScale = crowded ? 1.5 : 1;
  // Nodes labelled at any zoom in a crowded network: the gene of interest and
  // the best-connected nodes (about one in eight, at least 20).
  const keyNodes = useMemo(() => {
    if (!crowded) return null;
    const count = Math.max(20, Math.round(nodes.length / 8));
    const ranked = [...nodes].sort((a, b) => (deg[b.id] || 0) - (deg[a.id] || 0));
    const keep = new Set(ranked.slice(0, count).map((n) => n.id));
    nodes.forEach((n) => n.seed && keep.add(n.id));
    return keep;
  }, [crowded, nodes, deg]);

  const layoutOptions = useMemo(() => {
    // animate:false to prevent easing on hover-triggered renders
    const base = { animate: false, fit: true, padding: 20 };
    switch (layoutName) {
      case "concentric":
        return {
          ...base,
          name: "concentric",
          minNodeSpacing: 15,
          concentric: (node) => node.data("degree") || 0,
          levelWidth: () => 2,
        };
      case "breadthfirst":
        return {
          ...base,
          name: "breadthfirst",
          spacingFactor: 1.25,
          directed: true,
          avoidOverlap: true,
        };
      case "grid":
        return { ...base, name: "grid", avoidOverlap: true, spacingFactor: 1.1 };
      case "circle":
        return {
          ...base,
          name: "circle",
          avoidOverlap: true,
          spacingFactor: 1.2,
        };
      case "cose":
      default:
        // Large networks need more room between nodes, or they collapse into
        // one blob of overlapping circles.
        return {
          ...base,
          name: "cose",
          nodeOverlap: 20,
          idealEdgeLength: () => (crowded ? 90 : 80),
          nodeRepulsion: () => (crowded ? 900000 : 400000),
          gravity: crowded ? 60 : 80,
          numIter: crowded ? 1500 : 1000,
        };
    }
  }, [layoutName, crowded]);

  const colorForNode = useMemo(() => {
    const clamp = (val) => Math.max(0, Math.min(1, val));
    const lerp = (a, b, t) => a + (b - a) * t;
    const hexToRgb = (hex) => {
      const normalized = hex.replace("#", "");
      const bigint = Number.parseInt(normalized, 16);
      const r = (bigint >> 16) & 255;
      const g = (bigint >> 8) & 255;
      const b = bigint & 255;
      return { r, g, b };
    };
    const rgbToHex = ({ r, g, b }) => {
      const toHex = (v) => v.toString(16).padStart(2, "0");
      return `#${toHex(Math.round(r))}${toHex(Math.round(g))}${toHex(
        Math.round(b)
      )}`;
    };
    const blend = (colors, t) => {
      if (colors.length === 1) return colors[0];
      const scaled = clamp(t) * (colors.length - 1);
      const idx = Math.floor(scaled);
      const localT = clamp(scaled - idx);
      const start = hexToRgb(colors[idx]);
      const end = hexToRgb(colors[Math.min(idx + 1, colors.length - 1)]);
      return rgbToHex({
        r: lerp(start.r, end.r, localT),
        g: lerp(start.g, end.g, localT),
        b: lerp(start.b, end.b, localT),
      });
    };

    return (node) => {
      if (!node) return look.categories.default;
      if (colorMode === "degree") {
        const val = deg[node.id] || 0;
        const { min, max } = degreeStats;
        const denom = max - min || 1;
        const t = clamp((val - min) / denom);
        // pale to strong, ending on the shade that stands out on the background
        return blend(
          look.mode === "dark" ? ["#3a4374", "#7c86f2", "#e0e4ff"] : ["#c7d2fe", "#6366f1", "#312e81"],
          t
        );
      }
      if (colorMode === "kd") {
        const kdValue = Number.isFinite(node.kd)
          ? node.kd
          : typeof node.kd === "string"
          ? Number.parseFloat(node.kd)
          : 0;
        const { min, max } = kdStats;
        const denom = max - min || 1;
        const t = clamp((kdValue - min) / denom);
        // strongest knock-down (most negative) in the "lowers" colour of the theme
        return blend([look.edges.lower, look.categories.default, look.edges.raise], t);
      }
      return nodeColor(node, look);
    };
  }, [colorMode, degreeStats, kdStats, deg, look]);

  const stylesheet = useMemo(
    () => [
      {
        selector: "node",
        style: {
          label: (ele) =>
            showLabels && (!keyNodes || keyNodes.has(ele.id())) ? ele.data("label") || "" : "",
          "background-color": (ele) => colorForNode(nodeById.get(ele.id())),
          width: (ele) =>
            nodeSize(nodeById.get(ele.id()) || {}, deg, settings, maxDegree) * 2 * crowdScale,
          height: (ele) =>
            nodeSize(nodeById.get(ele.id()) || {}, deg, settings, maxDegree) * 2 * crowdScale,
          color: look.label,
          "font-size": crowded ? 20 : 10,
          "min-zoomed-font-size": 6,
          "font-weight": 600,
          "text-valign": "bottom",
          "text-halign": "center",
          "text-margin-y": 3,
          // halo in the background colour: labels stay readable over edges
          "text-outline-color": look.halo,
          "text-outline-width": 2,
          "text-outline-opacity": 1,
          "border-width": (ele) => (nodeById.get(ele.id())?.seed ? 3 : 1.5),
          "border-color": (ele) => (nodeById.get(ele.id())?.seed ? look.seedBorder : look.halo),
        },
      },
      {
        selector: "node:selected",
        style: { "border-width": 3, "border-color": look.hover },
      },
      // Hovering a node brings out its neighbourhood and fades the rest
      {
        selector: "node.gs-near",
        style: { label: showLabels ? "data(label)" : "", "z-index": 10 },
      },
      {
        selector: ".gs-faded",
        style: { opacity: 0.12, "text-opacity": 0 },
      },
      {
        selector: "edge.gs-near",
        style: { opacity: 0.95, "z-index": 10 },
      },
      {
        selector: "edge",
        style: {
          width: (ele) => edgeWidth({ Type2: ele.data("Type2") }),
          "line-color": (ele) => edgeColor({ Type2: ele.data("Type2"), value: ele.data("value") }, look),
          "target-arrow-color": (ele) => edgeColor({ Type2: ele.data("Type2"), value: ele.data("value") }, look),
          "curve-style": "bezier",
          "target-arrow-shape": "triangle",
          "arrow-scale": crowded ? 1.2 : 0.9,
          opacity: edges.length > 600 ? 0.35 : 0.75,
          "line-style": (ele) =>
            ele.data("Type2") === "Corr" ? "dashed" : "solid",
        },
      },
      {
        selector: "edge:selected",
        style: { "line-color": look.hover, "target-arrow-color": look.hover, opacity: 1 },
      },
      {
        selector: "node:selected",
        style: { label: showLabels ? "data(label)" : "" },
      },
    ],
    [nodeById, deg, settings, maxDegree, colorForNode, showLabels, look, crowded, crowdScale, edges.length, keyNodes]
  );

  // Run layout ONLY when the node set, the number of edges or layoutName
  // changes (not on hover / style updates). The node signature covers the
  // case of a new graph that happens to have the same node and edge counts.
  const dataKey = useMemo(
    () => `${nodeSignature(nodes)}:${edges.length}:${layoutName}`,
    [nodes, edges.length, layoutName]
  );

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const layout = cy.layout(layoutOptions);
    layout.run();
  }, [dataKey, layoutOptions]);

  // Tooltips (do not trigger layout). Mount-only: gene info comes from the
  // shared cache in utils, so loading it never re-runs this effect (which used
  // to remove the tooltip the moment the information arrived).
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return undefined;

    const tooltip = document.createElement("div");
    tooltip.setAttribute("data-cy-tooltip", "true");
    tooltip.style.cssText = TOOLTIP_CSS;
    document.body.appendChild(tooltip);

    // Id of the element the pointer is currently over (null when none).
    let hoveredId = null;

    const showTooltip = (e, content) => {
      tooltip.innerHTML = content;
      tooltip.style.display = "block";
      const x = e.originalEvent?.clientX ?? 0;
      const y = e.originalEvent?.clientY ?? 0;
      tooltip.style.left = x + 10 + "px";
      tooltip.style.top = y + 10 + "px";
    };
    const hideTooltip = () => {
      hoveredId = null;
      tooltip.style.display = "none";
    };

    const nodeHtml = (node, geneInfo, loading) => {
      const kd = node.data("kd");
      let html = `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(node.id())}`;
      if (geneInfo?.name) html += ` (${escapeHtml(geneInfo.name)})`;
      html += `</div>`;
      if (node.data("role")) html += `<div>${escapeHtml(node.data("role"))}</div>`;
      html += `<div>Neighbours: ${escapeHtml(node.data("degree"))}</div>`;
      if (Number.isFinite(kd)) html += `<div>Own mRNA under its perturbation: z = ${(+kd).toFixed(2)}</div>`;
      if (loading) {
        html += `<div style="font-style:italic;color:var(--gs-muted);margin-top:4px;">Loading gene info...</div>`;
      } else if (geneInfo?.description) {
        html += `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--gs-border);color:var(--gs-muted);">${escapeHtml(geneInfo.description)}</div>`;
      }
      return html;
    };

    // Neighbourhood focus: the hovered node, its links and its partners stay,
    // everything else fades (only worth it when there is a crowd to fade).
    const focus = (node) => {
      if (cy.nodes().length < 40) return;
      const near = node.closedNeighborhood();
      cy.batch(() => {
        cy.elements().addClass("gs-faded");
        near.removeClass("gs-faded").addClass("gs-near");
      });
    };
    const unfocus = () => {
      cy.batch(() => cy.elements().removeClass("gs-faded gs-near"));
    };
    const onNodeOut = () => {
      hideTooltip();
      unfocus();
    };

    const onNodeOver = (e) => {
      const node = e.target;
      const nodeId = node.id();
      hoveredId = nodeId;
      focus(node);
      showTooltip(e, nodeHtml(node, null, true));

      getGeneInfo(nodeId).then((geneInfo) => {
        // Only update when the pointer is still on the same node.
        if (hoveredId !== nodeId) return;
        tooltip.innerHTML = nodeHtml(node, geneInfo, false);
      });
    };

    const onEdgeOver = (e) => {
      const edge = e.target;
      hoveredId = edge.id();
      const value = edge.data("value");
      let html = `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(
        edge.source().id()
      )} → ${escapeHtml(edge.target().id())}</div>`;
      if (edge.data("label")) html += `<div>${escapeHtml(edge.data("label"))}</div>`;
      if (Number.isFinite(value)) {
        html += `<div>${edge.data("Type2") === "Corr" ? "r" : "z"} = ${(+value).toFixed(2)}</div>`;
      }
      showTooltip(e, html);
    };

    cy.on("mouseover", "node", onNodeOver);
    cy.on("mouseout", "node", onNodeOut);
    cy.on("mouseover", "edge", onEdgeOver);
    cy.on("mouseout", "edge", hideTooltip);

    return () => {
      hoveredId = null;
      cy.off("mouseover", "node", onNodeOver);
      cy.off("mouseout", "node", onNodeOut);
      unfocus();
      cy.off("mouseover", "edge", onEdgeOver);
      cy.off("mouseout", "edge", hideTooltip);
      tooltip.remove();
    };
  }, []);

  return (
    <>
      <ControlBar>
        <label style={controlLabelStyle}>
          Layout
          <select
            value={layoutName}
            onChange={(e) => setLayoutName(e.target.value)}
            style={selectStyle}
          >
            <option value="cose">CoSE (force)</option>
            <option value="concentric">Concentric</option>
            <option value="breadthfirst">Breadth-First</option>
            <option value="circle">Circle</option>
            <option value="grid">Grid</option>
          </select>
        </label>
        <label style={controlLabelStyle}>
          Color
          <select
            value={colorMode}
            onChange={(e) => setColorMode(e.target.value)}
            style={selectStyle}
          >
            <option value="category">Category</option>
            <option value="degree">Degree</option>
            <option value="kd">Knock-down strength</option>
          </select>
        </label>
        <label style={{ ...checkLabelStyle, height: 28 }}>
          <input
            type="checkbox"
            checked={showLabels}
            onChange={(e) => setShowLabels(e.target.checked)}
          />
          Labels
        </label>
      </ControlBar>
      <div style={canvasFrame(look, height)}>
        <CytoscapeComponent
          elements={elements}
          stylesheet={stylesheet}
          style={{ width: "100%", height: "100%" }}
          layout={layoutOptions}
          wheelSensitivity={0.2}
          cy={(cy) => (cyRef.current = cy)}
        />
      </div>
    </>
  );
}

// ------------------ Enhanced Sigma.js renderer with full interactivity ------------------
function SigmaRenderer({ nodes, edges, deg, height, settings, nodeById, look }) {
  const [sigmaLayout, setSigmaLayout] = useState("fa2");
  const [hoveredNode, setHoveredNode] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [tooltip, setTooltip] = useState(null);
  const [showLabels, setShowLabels] = useState(true);
  const [nodeSizeMode, setNodeSizeMode] = useState("degree"); // 'degree' | 'knockdown' | 'fixed'
  // Latest hovered node; a gene-info lookup that resolves late is ignored.
  const hoverRef = useRef(null);
  // Colours of the current theme. The graph (and its layout) is NOT rebuilt
  // when only the theme changes: the effect below recolours it in place.
  const lookRef = useRef(look);
  lookRef.current = look;

  // Create the graph with enhanced features
  const graph = useMemo(() => {
    if (!GraphClass) return null;

    try {
      // multi: true - an expression edge and a correlation edge may connect the
      // same ordered pair of genes; a simple graph would throw on the second.
      const g = new GraphClass({ multi: true, type: "directed", allowSelfLoops: false });

      let maxNeighbourCount = 0;
      nodes.forEach((n) => {
        if ((n?.neighbourCount || 0) > maxNeighbourCount) maxNeighbourCount = n.neighbourCount;
      });

      // Add nodes with enhanced properties
      const radius = Math.max(50, nodes.length * 3);
      nodes.forEach((n, i) => {
        if (!n?.id) return;
        const id = String(n.id);
        if (g.hasNode(id)) return;
        const angle = (2 * Math.PI * i) / nodes.length;
        const x = Number.isFinite(n.x) ? n.x : radius * Math.cos(angle);
        const y = Number.isFinite(n.y) ? n.y : radius * Math.sin(angle);

        // Dynamic node sizing
        let size = 8;
        if (nodeSizeMode === "degree") {
          size = 8 + Math.min(12, (deg[n.id] || 0) * 1.5);
        } else if (nodeSizeMode === "knockdown" && n.kd !== undefined) {
          size = 8 + Math.abs(n.kd) * 4;
        } else if (nodeSizeMode === "neighbourCount") {
          // Use neighbor count for sizing, similar to original module
          const neighbourCount = n.neighbourCount || 0;
          const minSize = 6;
          const maxSize = 30;
          const minNeighbours = 1;
          const maxNeighbours = Math.max(10, maxNeighbourCount);
          const sizeRange = maxSize - minSize;
          const neighbourRange = maxNeighbours - minNeighbours;

          if (neighbourRange > 0) {
            const normalizedCount = (neighbourCount - minNeighbours) / neighbourRange;
            size = Math.max(3, minSize + normalizedCount * sizeRange);
          } else {
            size = 8 + Math.min(6, neighbourCount);
          }
        }
        if (!Number.isFinite(size)) size = 8;

        g.addNode(id, {
          x,
          y,
          size,
          label: id,
          color: nodeColor(n, lookRef.current),
          seed: !!n.seed,
          category: n.category,
          role: n.role || "",
          kd: n.kd,
          degree: deg[n.id] || 0,
          neighbourCount: n.neighbourCount || 0,
          // Enhanced properties for interactivity
          highlighted: false,
          selected: false,
          hovered: false,
        });
      });

      // Add edges with enhanced properties
      edges.forEach((e) => {
        const s = String(e.source);
        const t = String(e.target);
        if (s === t || !g.hasNode(s) || !g.hasNode(t)) return;

        g.addEdge(s, t, {
          size: edgeWidth(e),
          color: edgeColor(e, lookRef.current),
          Type2: e.Type2,
          Type: e.Type,
          value: e.value,
          highlighted: false,
        });
      });

      // Apply layout
      switch (sigmaLayout) {
        case "circular":
          circular.assign(g, { scale: Math.max(200, g.order * 4) });
          break;
        case "grid":
          assignSeeded(g, (points) => seedGrid(points, undefined, 40));
          break;
        case "radial":
          assignSeeded(g, (points) => seedRadialByCategory(points, (p) => p.category, 140));
          break;
        case "random+noverlap":
          randomLayout.assign(g, { scale: Math.max(200, g.order * 6) });
          noverlap.assign(g, { maxIterations: 200, settings: { margin: 4 } });
          break;
        case "fa2":
        default:
          if (forceAtlas2?.assign) {
            forceAtlas2.assign(g, {
              iterations: 250,
              settings: {
                slowDown: 10,
                gravity: 1.2,
                startingIterations: 5,
                barnesHutOptimize: g.order > 100,
                scalingRatio: 10,
              },
            });
          }
      }

      return g;
    } catch (err) {
      console.error("Sigma graph could not be built:", err);
      return null;
    }
  }, [nodes, edges, deg, sigmaLayout, nodeSizeMode]);

  // Theme change: new colours, same positions
  useEffect(() => {
    if (graph) recolourGraph(graph, look);
  }, [graph, look]);

  // Tooltip: shown immediately, completed when the (cached) gene info arrives.
  // Stable identity, so the Sigma event listeners are registered only once.
  const handleNodeHover = useCallback((nodeId) => {
    hoverRef.current = nodeId || null;
    if (!nodeId) {
      setTooltip(null);
      setHoveredNode(null);
      return;
    }

    setHoveredNode(nodeId);

    const node = nodeById?.get(nodeId);
    const base = {
      nodeId,
      node,
      geneInfo: null,
      degree: deg[nodeId] || 0,
      neighbourCount: node?.neighbourCount || 0,
      role: node?.role,
      kd: node?.kd,
    };
    setTooltip(base);

    getGeneInfo(nodeId).then((geneInfo) => {
      if (hoverRef.current !== nodeId || !geneInfo) return;
      setTooltip({ ...base, geneInfo });
    });
  }, [nodeById, deg]);

  const handleNodeClick = useCallback((nodeId) => setSelectedNode(nodeId), []);

  if (!graph) {
    return <SigmaFallback nodes={nodes} edges={edges} height={height} />;
  }

  // Hover label in the theme's colours (the library default is a white box)
  const drawThemedHover = (context, data, sigmaSettings) => {
    const size = sigmaSettings.labelSize;
    context.font = `${sigmaSettings.labelWeight} ${size}px ${sigmaSettings.labelFont}`;
    const label = typeof data.label === "string" ? data.label : "";
    const pad = 4;
    const textWidth = label ? context.measureText(label).width : 0;
    context.beginPath();
    context.arc(data.x, data.y, data.size + 3, 0, Math.PI * 2);
    context.fillStyle = look.hoverSoft;
    context.fill();
    if (!label) return;
    const x = data.x + data.size + 4;
    const boxHeight = size + pad * 2;
    context.fillStyle = look.surface;
    context.strokeStyle = look.border;
    context.lineWidth = 1;
    context.beginPath();
    context.rect(x, data.y - boxHeight / 2, textWidth + pad * 2, boxHeight);
    context.fill();
    context.stroke();
    context.fillStyle = look.label;
    context.fillText(label, x + pad, data.y + size / 3);
  };

  return (
    <>
      <ControlBar>
        <label style={controlLabelStyle}>
          Layout
          <select
            value={sigmaLayout}
            onChange={(e) => setSigmaLayout(e.target.value)}
            style={selectStyle}
          >
            <option value="fa2">ForceAtlas2</option>
            <option value="circular">Circular</option>
            <option value="grid">Grid</option>
            <option value="radial">Radial (by category)</option>
            <option value="random+noverlap">Random + Noverlap</option>
          </select>
        </label>

        <label style={controlLabelStyle}>
          Node Size
          <select
            value={nodeSizeMode}
            onChange={(e) => setNodeSizeMode(e.target.value)}
            style={selectStyle}
          >
            <option value="degree">By Degree</option>
            <option value="knockdown">By knock-down strength</option>
            <option value="neighbourCount">By Neighbor Count</option>
            <option value="fixed">Fixed</option>
          </select>
        </label>

        <label style={checkLabelStyle}>
          <input
            type="checkbox"
            checked={showLabels}
            onChange={(e) => setShowLabels(e.target.checked)}
          />
          Show Labels
        </label>
      </ControlBar>
      <div style={canvasFrame(look, height)}>

        {/* Enhanced Tooltip */}
        {tooltip && (
          <div style={{
            position: "absolute",
            left: "12px",
            top: "12px",
            background: "var(--gs-surface)",
            color: "var(--gs-text)",
            border: "1px solid var(--gs-border-strong)",
            padding: "10px 12px",
            borderRadius: 8,
            fontSize: 12,
            lineHeight: 1.45,
            maxWidth: "300px",
            zIndex: 15,
            boxShadow: "var(--gs-shadow-pop)",
          }}>
            <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 14 }}>
              {tooltip.nodeId}
              {tooltip.geneInfo?.name && (
                <span style={{ fontWeight: 400, color: "var(--gs-muted)", marginLeft: 4 }}>
                  ({tooltip.geneInfo.name})
                </span>
              )}
            </div>
            {tooltip.role && <div>{tooltip.role}</div>}
            <div>Neighbours: {tooltip.neighbourCount}</div>
            {Number.isFinite(tooltip.kd) && <div>Own mRNA under its perturbation: z = {(+tooltip.kd).toFixed(2)}</div>}
            {tooltip.geneInfo?.description && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--gs-border)", color: "var(--gs-muted)", fontSize: 11, lineHeight: 1.4 }}>
                {tooltip.geneInfo.description}
              </div>
            )}
          </div>
        )}

        <SigmaContainer
          // remounted on a theme switch: label and hover colours are settings
          key={look.mode}
          style={{ width: "100%", height: "100%", background: look.background }}
          graph={graph}
          settings={{
            allowInvalidContainer: true,
            enableEdgeEvents: true,
            renderLabels: showLabels,
            renderEdgeLabels: false,
            labelRenderedSizeThreshold: 8,
            labelSize: 12,
            labelFont: 'Inter, "Segoe UI", Arial, sans-serif',
            labelWeight: '600',
            labelColor: { color: look.label },
            defaultEdgeColor: look.edges.Exp,
            labelDensity: 0.5,
            labelGridCellSize: 100,
            minCameraRatio: 0.1,
            maxCameraRatio: 10,
            // Enhanced interactivity
            enableNodeDrag: true,
            zIndex: true,
            // Labels use sigma's default renderer; the hover box follows the theme
            defaultDrawNodeHover: drawThemedHover,
          }}
        >
          <SigmaAutoFit />
          <SigmaInteractivity
            onNodeHover={handleNodeHover}
            onNodeClick={handleNodeClick}
            selectedNode={selectedNode}
            hoveredNode={hoveredNode}
          />
          <ControlsContainer position="bottom-right">
            <ZoomControl />
            <FullScreenControl />
          </ControlsContainer>
        </SigmaContainer>
      </div>
    </>
  );
}


// Enhanced interactivity component for SigmaJS
function SigmaInteractivity({ onNodeHover, onNodeClick, selectedNode, hoveredNode }) {
  const sigma = useSigma?.();

  useEffect(() => {
    if (!sigma) return undefined;

    // Named handlers: the very same function objects are passed to off(), so
    // every listener added here is removed again on cleanup.
    const handleEnterNode = (event) => onNodeHover?.(event.node);
    const handleLeaveNode = () => onNodeHover?.(null);
    const handleClickNode = (event) => onNodeClick?.(event.node);
    const handleClickStage = () => onNodeClick?.(null);

    sigma.on('enterNode', handleEnterNode);
    sigma.on('leaveNode', handleLeaveNode);
    sigma.on('clickNode', handleClickNode);
    sigma.on('clickStage', handleClickStage);

    return () => {
      sigma.off('enterNode', handleEnterNode);
      sigma.off('leaveNode', handleLeaveNode);
      sigma.off('clickNode', handleClickNode);
      sigma.off('clickStage', handleClickStage);
    };
  }, [sigma, onNodeHover, onNodeClick]);

  // Update node highlighting
  useEffect(() => {
    if (!sigma) return;

    const graph = sigma.getGraph();
    if (!graph) return;

    // Reset all nodes
    graph.forEachNode((nodeId) => {
      graph.setNodeAttribute(nodeId, 'highlighted', false);
      graph.setNodeAttribute(nodeId, 'selected', false);
    });

    // Highlight hovered node (it may belong to a previous graph)
    if (hoveredNode && graph.hasNode(hoveredNode)) {
      graph.setNodeAttribute(hoveredNode, 'highlighted', true);
    }

    // Highlight selected node
    if (selectedNode && graph.hasNode(selectedNode)) {
      graph.setNodeAttribute(selectedNode, 'selected', true);
    }

    // Refresh the renderer
    sigma.refresh();
  }, [sigma, hoveredNode, selectedNode]);

  return null;
}

// Show the whole graph when a Sigma instance is created.
// Sigma cameras work in normalised coordinates: (0.5, 0.5) with ratio 1 frames
// the entire graph, whatever the graph's own coordinate range is.
function SigmaAutoFit() {
  const sigma = useSigma?.();
  useEffect(() => {
    if (!sigma) return;
    const g = sigma.getGraph();
    if (!g || g.order === 0) return;
    try {
      sigma.getCamera().setState({ x: 0.5, y: 0.5, ratio: 1, angle: 0 });
    } catch (e) {
      // keep the default camera
    }
  }, [sigma]);
  return null;
}

// ------------------ ForceGraph2D renderer (layouts + drag + details) ------------------
function ForceGraph2DRenderer({ nodes, edges, deg, height, settings, nodeById, maxDegree, look }) {
  const [layout, setLayout] = useState("force"); // 'force' | 'circular' | 'grid' | 'radialByCategory' | 'layersByDegree'
  const [hoverNode, setHoverNode] = useState(null);
  const [hoverLink, setHoverLink] = useState(null);
  const [selNode, setSelNode] = useState(null);
  const [nodeTooltips, setNodeTooltips] = useState({});

  const data = useMemo(
    () => ({
      nodes: nodes.map((n) => ({
        id: n.id,
        category: n.category,
        seed: n.seed,
        role: n.role || "",
        kd: n.kd,
        degree: n.neighbourCount ?? deg[n.id] ?? 0,
      })),
      links: edges.map((e) => ({
        source: e.source,
        target: e.target,
        value: e.value,
        t2: e.Type2,
        label: e.label || "",
      })),
    }),
    [nodes, edges, deg]
  );

  const fgRef = useRef();

  // Force vs static layouts.
  // Static layouts pin every node at its seeded position; "Force" releases the
  // pins and reheats the simulation. The forces themselves are never removed,
  // so switching back to "Force" always works and links stay resolved.
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;

    const n = data.nodes;

    if (layout === "force") {
      fg.d3Force("charge")?.strength(-120);
      fg.d3Force("link")?.distance(80).strength(0.6);
      fg.d3Force("center")?.strength(0.1);
      n.forEach((node) => {
        node.fx = undefined;
        node.fy = undefined;
      });
      fg.d3ReheatSimulation?.();
      return;
    }

    // Static: seed positions and pin them
    if (layout === "circular") seedCircular(n, 260);
    else if (layout === "grid") seedGrid(n);
    else if (layout === "radialByCategory") seedRadialByCategory(n, (x) => x.category, 160);
    else if (layout === "layersByDegree") seedLayersByDegree(n, (x) => x.degree, 90);

    n.forEach((node) => {
      node.fx = node.x;
      node.fy = node.y;
    });

    fg.d3ReheatSimulation?.();
    fg.refresh?.(); // only the 3D graph has refresh()
    try {
      fg.zoomToFit?.(400, 60);
    } catch (e) {
      // zoomToFit can fail before the first frame; harmless
    }
  }, [layout, data]);

  // Drag handlers keep node in place
  const handleNodeDrag = useCallback((node) => {
    node.fx = node.x;
    node.fy = node.y;
  }, []);
  const handleNodeDragEnd = useCallback((node) => {
    node.fx = node.x;
    node.fy = node.y;
  }, []);

  const getNode = (id) => nodeById?.get(id);

  // Fetch gene info on first hover (shared, cached lookup in utils)
  useEffect(() => {
    if (!hoverNode) return undefined;
    const nodeId = hoverNode.id;
    if (nodeTooltips[nodeId] !== undefined) return undefined;

    let cancelled = false;
    getGeneInfo(nodeId).then((geneInfo) => {
      if (cancelled) return;
      // false = looked up, nothing available (stops the "Loading" hint)
      setNodeTooltips((p) => ({ ...p, [nodeId]: geneInfo || false }));
    });
    return () => {
      cancelled = true;
    };
  }, [hoverNode, nodeTooltips]);

  const getNodeLabel = useCallback(
    (n) => {
      const geneInfo = nodeTooltips[n.id];
      let label = escapeHtml(n.id);
      if (geneInfo?.name) label += ` (${escapeHtml(geneInfo.name)})`;
      if (n.role) label += `<br/>${escapeHtml(n.role)}`;
      label += `<br/>Neighbours: ${escapeHtml(n.degree)}`;
      if (Number.isFinite(n.kd)) label += `<br/>Own mRNA under its perturbation: z = ${(+n.kd).toFixed(2)}`;
      if (geneInfo?.description) {
        const d =
          geneInfo.description.length > 120
            ? geneInfo.description.slice(0, 120) + "..."
            : geneInfo.description;
        label += `<br/><br/>${escapeHtml(d)}`;
      } else if (hoverNode?.id === n.id && geneInfo === undefined) {
        label += `<br/><br/>Loading gene info...`;
      }
      return label;
    },
    [nodeTooltips, hoverNode]
  );

  return (
    <>
      <ControlBar>
        <label style={controlLabelStyle}>
          Layout
          <select value={layout} onChange={(e) => setLayout(e.target.value)} style={selectStyle}>
            <option value="force">Force</option>
            <option value="circular">Circular</option>
            <option value="grid">Grid</option>
            <option value="radialByCategory">Radial by Category</option>
            <option value="layersByDegree">Layers by Degree</option>
          </select>
        </label>
      </ControlBar>
      <div style={canvasFrame(look, height)}>

        <ForceGraph2D
          ref={fgRef}
          graphData={data}
          height={height}
          backgroundColor={look.background}
          cooldownTicks={layout === "force" ? 100 : 0}
          nodeRelSize={1}
          // The library's hit area and arrow offset follow nodeVal (area), not the
          // custom drawing below; without it only a ~2 px centre reacted and the
          // arrowheads were hidden under the node.
          nodeVal={(node) => nodeSize(getNode(node.id) || {}, deg, settings, maxDegree) ** 2}
          enableNodeDrag={true}
          onNodeDrag={handleNodeDrag}
          onNodeDragEnd={handleNodeDragEnd}
          onNodeHover={setHoverNode}
          onLinkHover={setHoverLink}
          onNodeClick={(n) => setSelNode(n)}
          nodeLabel={(n) => getNodeLabel(n)}
          linkLabel={(l) =>
            `${escapeHtml(l.source?.id || l.source)} → ${escapeHtml(l.target?.id || l.target)}${
              l.label ? `<br/>${escapeHtml(l.label)}` : ""
            }${Number.isFinite(l.value) ? `<br/>${l.t2 === "Corr" ? "r" : "z"} = ${(+l.value).toFixed(2)}` : ""}`
          }
          linkDirectionalArrowLength={6}
          linkDirectionalArrowRelPos={1}
          linkWidth={(l) => (l === hoverLink ? 3 : l.t2 === "Corr" ? EDGE_WIDTHS.Corr : EDGE_WIDTHS.Exp)}
          linkColor={(l) => (l === hoverLink ? look.hover : edgeColor({ Type2: l.t2, value: l.value }, look))}
          linkLineDash={(l) => (l.t2 === "Corr" ? [4, 2] : null)}
          linkDirectionalParticles={(l) => (l === hoverLink ? 4 : 0)}
          linkDirectionalParticleSpeed={0.006}
          nodeCanvasObject={(node, ctx, globalScale) => {
            const ndata = getNode(node.id) || {};
            const size = nodeSize(ndata, deg, settings, maxDegree);
            const color = nodeColor(ndata, look);

            if (hoverNode?.id === node.id || selNode?.id === node.id) {
              ctx.beginPath();
              ctx.arc(node.x, node.y, size + 6, 0, 2 * Math.PI, false);
              ctx.fillStyle = look.hoverSoft;
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(node.x, node.y, size, 0, 2 * Math.PI, false);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = look.halo;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // label with a halo in the background colour
            const fontSize = Math.max(8, 10 / Math.sqrt(globalScale));
            ctx.font = `600 ${fontSize}px Inter, "Segoe UI", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.lineJoin = "round";
            ctx.lineWidth = Math.max(2, fontSize / 4);
            ctx.strokeStyle = look.halo;
            ctx.strokeText(node.id, node.x, node.y + size + 3);
            ctx.fillStyle = look.label;
            ctx.fillText(node.id, node.x, node.y + size + 3);
          }}
        />

        {selNode && (
          <DetailsCard
            node={selNode}
            info={nodeTooltips[selNode.id]}
            onClose={() => setSelNode(null)}
          />
        )}
      </div>
    </>
  );
}

// ------------------ ForceGraph3D renderer (layouts + drag + details) ------------------
function ForceGraph3DRenderer({ nodes, edges, deg, height, settings, look }) {
  const [layout, setLayout] = useState("force"); // 'force' | 'circular' | 'grid' | 'radialByCategory' | 'layersByDegree'
  const [hoverNode, setHoverNode] = useState(null);
  const [hoverLink, setHoverLink] = useState(null);
  const [selNode, setSelNode] = useState(null);
  const [nodeTooltips, setNodeTooltips] = useState({});

  const data = useMemo(
    () => ({
      nodes: nodes.map((n) => ({
        id: n.id,
        category: n.category,
        seed: n.seed,
        role: n.role || "",
        kd: n.kd,
        degree: n.neighbourCount ?? deg[n.id] ?? 0,
      })),
      links: edges.map((e) => ({
        source: e.source,
        target: e.target,
        value: e.value,
        t2: e.Type2,
        label: e.label || "",
      })),
    }),
    [nodes, edges, deg]
  );

  const fgRef = useRef();

  // Force vs static layouts.
  // Static layouts pin every node at its seeded position; "Force" releases the
  // pins and reheats the simulation. The forces themselves are never removed,
  // so switching back to "Force" always works and links stay resolved.
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;

    const n = data.nodes;

    if (layout === "force") {
      fg.d3Force("charge")?.strength(-120);
      fg.d3Force("link")?.distance(80).strength(0.6);
      fg.d3Force("center")?.strength(0.1);
      n.forEach((node) => {
        node.fx = undefined;
        node.fy = undefined;
        node.fz = undefined;
      });
      fg.d3ReheatSimulation?.();
      return;
    }

    // Static: seed positions and pin them
    if (layout === "circular") seedCircular3D(n, 260);
    else if (layout === "grid") seedGrid3D(n);
    else if (layout === "radialByCategory") seedRadialByCategory3D(n, (x) => x.category, 160);
    else if (layout === "layersByDegree") seedLayersByDegree3D(n, (x) => x.degree, 120);

    n.forEach((node) => {
      node.fx = node.x;
      node.fy = node.y;
      node.fz = node.z;
    });

    fg.d3ReheatSimulation?.();
    fg.refresh?.(); // only the 3D graph has refresh()
    try {
      fg.zoomToFit?.(400, 60);
    } catch (e) {
      // zoomToFit can fail before the first frame; harmless
    }
  }, [layout, data]);

  // Drag handlers keep node in place
  const handleNodeDrag = useCallback((node) => {
    node.fx = node.x;
    node.fy = node.y;
    node.fz = node.z;
  }, []);
  const handleNodeDragEnd = useCallback((node) => {
    node.fx = node.x;
    node.fy = node.y;
    node.fz = node.z;
  }, []);

  // Fetch gene info on first hover (shared, cached lookup in utils)
  useEffect(() => {
    if (!hoverNode) return undefined;
    const nodeId = hoverNode.id;
    if (nodeTooltips[nodeId] !== undefined) return undefined;

    let cancelled = false;
    getGeneInfo(nodeId).then((geneInfo) => {
      if (cancelled) return;
      // false = looked up, nothing available (stops the "Loading" hint)
      setNodeTooltips((p) => ({ ...p, [nodeId]: geneInfo || false }));
    });
    return () => {
      cancelled = true;
    };
  }, [hoverNode, nodeTooltips]);

  const getNodeLabel = useCallback(
    (n) => {
      const geneInfo = nodeTooltips[n.id];
      let label = escapeHtml(n.id);
      if (geneInfo?.name) label += ` (${escapeHtml(geneInfo.name)})`;
      if (n.role) label += `<br/>${escapeHtml(n.role)}`;
      label += `<br/>Neighbours: ${escapeHtml(n.degree)}`;
      if (Number.isFinite(n.kd)) label += `<br/>Own mRNA under its perturbation: z = ${(+n.kd).toFixed(2)}`;
      if (geneInfo?.description) {
        const d =
          geneInfo.description.length > 120
            ? geneInfo.description.slice(0, 120) + "..."
            : geneInfo.description;
        label += `<br/><br/>${escapeHtml(d)}`;
      } else if (hoverNode?.id === n.id && geneInfo === undefined) {
        label += `<br/><br/>Loading gene info...`;
      }
      return label;
    },
    [nodeTooltips, hoverNode]
  );

  return (
    <>
      <ControlBar>
        <label style={controlLabelStyle}>
          Layout
          <select value={layout} onChange={(e) => setLayout(e.target.value)} style={selectStyle}>
            <option value="force">Force</option>
            <option value="circular">Circular</option>
            <option value="grid">Grid</option>
            <option value="radialByCategory">Radial by Category</option>
            <option value="layersByDegree">Layers by Degree</option>
          </select>
        </label>
      </ControlBar>
      <div style={canvasFrame(look, height)}>

        <ForceGraph3D
          ref={fgRef}
          graphData={data}
          height={height}
          backgroundColor={look.background}
          cooldownTicks={layout === "force" ? 100 : 0}
          nodeRelSize={4}
          enableNodeDrag={true}
          onNodeDrag={handleNodeDrag}
          onNodeDragEnd={handleNodeDragEnd}
          onNodeHover={setHoverNode}
          onLinkHover={setHoverLink}
          onNodeClick={(n) => setSelNode(n)}
          nodeLabel={(n) => getNodeLabel(n)}
          linkLabel={(l) =>
            `${escapeHtml(l.source?.id || l.source)} → ${escapeHtml(l.target?.id || l.target)}${
              l.label ? `<br/>${escapeHtml(l.label)}` : ""
            }${Number.isFinite(l.value) ? `<br/>${l.t2 === "Corr" ? "r" : "z"} = ${(+l.value).toFixed(2)}` : ""}`
          }
          linkDirectionalArrowLength={4}
          linkDirectionalArrowRelPos={1}
          linkWidth={(l) => (l === hoverLink ? 2.5 : l.t2 === "Corr" ? 1 : 1.4)}
          linkColor={(l) => (l === hoverLink ? look.hover : edgeColor({ Type2: l.t2, value: l.value }, look))}
          linkOpacity={0.6}
          linkDirectionalParticles={(l) => (l === hoverLink ? 6 : 0)}
          linkDirectionalParticleSpeed={0.01}
          // Default 3D node (sphere) color:
          nodeColor={(n) => nodeColor(n, look)}
          nodeOpacity={0.95}
        />

        {selNode && (
          <DetailsCard
            node={selNode}
            info={nodeTooltips[selNode.id]}
            onClose={() => setSelNode(null)}
          />
        )}
      </div>
    </>
  );
}

// ------------------ Shared UI bits ------------------
function DetailsCard({ node, info, onClose }) {
  return (
    <div
      style={{
        position: "absolute",
        right: 12,
        top: 12,
        zIndex: 6,
        background: "var(--gs-surface)",
        color: "var(--gs-text)",
        border: "1px solid var(--gs-border-strong)",
        padding: "10px 12px",
        borderRadius: 8,
        boxShadow: "var(--gs-shadow-pop)",
        minWidth: 220,
        maxWidth: 350,
        fontSize: 12,
        lineHeight: 1.45,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <strong>
          {node.id}
          {info?.name && (
            <span style={{ fontWeight: "normal", fontSize: 11, color: "var(--gs-muted)" }}>
              {" "}
              ({info.name})
            </span>
          )}
        </strong>
        <button
          onClick={onClose}
          style={{ border: 0, background: "transparent", color: "var(--gs-muted)", cursor: "pointer", fontSize: 16 }}
          aria-label="Close details"
          title="Close"
        >
          ✕
        </button>
      </div>
      {node.role && <div>{node.role}</div>}
      <div>Neighbours: {node.degree ?? 0}</div>
      {Number.isFinite(node.kd) && <div>Own mRNA under its perturbation: z = {(+node.kd).toFixed(2)}</div>}
      {info?.description && (
        <div
          style={{
            marginTop: 8,
            paddingTop: 8,
            borderTop: "1px solid var(--gs-border)",
            fontSize: 11,
            lineHeight: 1.4,
            color: "var(--gs-muted)",
          }}
        >
          {info.description}
        </div>
      )}
    </div>
  );
}

/** Positions a graphology graph with one of the array seeders below. */
function assignSeeded(graph, seed) {
  const points = graph.mapNodes((id, attributes) => ({ id, category: attributes.category }));
  seed(points);
  points.forEach((point) => graph.mergeNodeAttributes(point.id, { x: point.x, y: point.y }));
}

// ------------------ Static layout seeders (2D) ------------------
function seedCircular(arr, r = 200) {
  const n = arr.length || 1;
  arr.forEach((node, i) => {
    const a = (2 * Math.PI * i) / n;
    node.x = r * Math.cos(a);
    node.y = r * Math.sin(a);
  });
}
function seedGrid(arr, cols = Math.ceil(Math.sqrt(arr.length)), gap = 40) {
  arr.forEach((node, i) => {
    const row = Math.floor(i / cols),
      col = i % cols;
    node.x = col * gap;
    node.y = row * gap;
  });
}
function seedRadialByCategory(arr, getCat = (n) => n.category, ringGap = 140) {
  const groups = new Map();
  arr.forEach((n) => {
    const c = getCat(n) ?? "0";
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(n);
  });
  const cats = [...groups.keys()].sort();
  cats.forEach((c, idx) => {
    const ring = (idx + 1) * ringGap;
    seedCircular(groups.get(c), ring);
  });
}
function seedLayersByDegree(arr, getDeg = (n) => n.degree, gap = 70) {
  const byDeg = new Map();
  arr.forEach((n) => {
    const d = getDeg(n) || 0;
    if (!byDeg.has(d)) byDeg.set(d, []);
    byDeg.get(d).push(n);
  });
  const degs = [...byDeg.keys()].sort((a, b) => a - b);
  degs.forEach((d, i) => {
    const layer = byDeg.get(d);
    const y = i * gap;
    seedCircular(layer, 200);
    layer.forEach((n) => {
      n.y += y;
    });
  });
}

// ------------------ Static layout seeders (3D) ------------------
function seedCircular3D(arr, r = 200) {
  const n = arr.length || 1;
  arr.forEach((node, i) => {
    const a = (2 * Math.PI * i) / n;
    node.x = r * Math.cos(a);
    node.y = r * Math.sin(a);
    node.z = 0;
  });
}
function seedGrid3D(arr, cols = Math.ceil(Math.sqrt(arr.length)), gap = 40) {
  arr.forEach((node, i) => {
    const row = Math.floor(i / cols),
      col = i % cols;
    node.x = col * gap;
    node.y = row * gap;
    node.z = (Math.random() - 0.5) * gap; // small depth jitter
  });
}
function seedRadialByCategory3D(arr, getCat = (n) => n.category, ringGap = 140) {
  const groups = new Map();
  arr.forEach((n) => {
    const c = getCat(n) ?? "0";
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(n);
  });
  const cats = [...groups.keys()].sort();
  cats.forEach((c, idx) => {
    const ring = (idx + 1) * ringGap;
    const g = groups.get(c);
    const n = g.length || 1;
    g.forEach((node, i) => {
      const a = (2 * Math.PI * i) / n;
      node.x = ring * Math.cos(a);
      node.y = ring * Math.sin(a);
      node.z = (idx - cats.length / 2) * 80; // stacked rings in Z
    });
  });
}
function seedLayersByDegree3D(arr, getDeg = (n) => n.degree, gap = 120) {
  const byDeg = new Map();
  arr.forEach((n) => {
    const d = getDeg(n) || 0;
    if (!byDeg.has(d)) byDeg.set(d, []);
    byDeg.get(d).push(n);
  });
  const degs = [...byDeg.keys()].sort((a, b) => a - b);
  degs.forEach((d, i) => {
    const layer = byDeg.get(d);
    const z = (i - degs.length / 2) * gap;
    seedCircular(layer, 200);
    layer.forEach((n) => {
      n.z = z;
    });
  });
}

// ------------------ Direct Sigma renderer (using direct sigma library) ------------------
function DirectSigmaRenderer({ nodes, edges, deg, height, look }) {
  const containerRef = useRef(null);
  const sigmaRef = useRef(null);
  const graphRef = useRef(null);
  // The layout is computed once per network; a theme change only recolours (below)
  const lookRef = useRef(look);
  lookRef.current = look;

  useEffect(() => {
    if (!DirectSigma || !containerRef.current) return;

    try {
      // Create a new graph instance
      // multi: true - parallel Exp/Corr edges between the same genes are allowed
      const g = new GraphClass({ multi: true, type: "directed", allowSelfLoops: false });

      // Add nodes
      const radius = Math.max(50, nodes.length * 3);
      nodes.forEach((n, i) => {
        if (!n?.id) return;
        const angle = (2 * Math.PI * i) / nodes.length;
        const x = Number.isFinite(n.x) ? n.x : radius * Math.cos(angle);
        const y = Number.isFinite(n.y) ? n.y : radius * Math.sin(angle);
        const size = 5 + Math.min(15, (deg[n.id] || 0) * 1.2);
        
        g.addNode(String(n.id), {
          x,
          y,
          size,
          label: String(n.id),
          color: nodeColor(n, lookRef.current),
          seed: !!n.seed,
          category: n.category,
          kd: n.kd,
          degree: deg[n.id] || 0,
        });
      });

      // Add edges
      edges.forEach((e) => {
        const s = String(e.source);
        const t = String(e.target);
        if (s === t || !g.hasNode(s) || !g.hasNode(t)) return;
        
        g.addEdge(s, t, {
          size: edgeWidth(e),
          color: edgeColor(e, lookRef.current),
          Type2: e.Type2,
          Type: e.Type,
          value: e.value,
        });
      });

      if (forceAtlas2?.assign) {
        forceAtlas2.assign(g, {
          iterations: 250,
          settings: { slowDown: 10, gravity: 1.2, startingIterations: 5, barnesHutOptimize: g.order > 100, scalingRatio: 10 },
        });
      }

      // Create Sigma instance
      const sigma = new DirectSigma(g, containerRef.current, {
        labelColor: { color: lookRef.current.label },
        defaultEdgeColor: lookRef.current.edges.Exp,
      });
      sigmaRef.current = sigma;
      graphRef.current = g;

      return () => {
        if (sigmaRef.current) {
          sigmaRef.current.kill();
          sigmaRef.current = null;
        }
        graphRef.current = null;
        g?.clear?.();
      };
    } catch (err) {
      console.error("DirectSigmaRenderer error:", err);
    }
  }, [nodes, edges, deg]);

  // Theme change: new colours, same positions
  useEffect(() => {
    if (graphRef.current) recolourGraph(graphRef.current, look);
    const sigma = sigmaRef.current;
    if (sigma?.setSetting) {
      sigma.setSetting("labelColor", { color: look.label });
      sigma.setSetting("defaultEdgeColor", look.edges.Exp);
    }
  }, [look]);

  return (
    <div style={canvasFrame(look, height)}>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}

// ------------------ Fallback renderers ------------------
function CytoscapeFallback({ nodes, edges, height }) {
  return (
    <div
      style={fallbackStyle(height)}
    >
      <div>
        <h3>Cytoscape Not Available</h3>
        <p>
          {nodes.length} nodes, {edges.length} edges ready to render
        </p>
      </div>
    </div>
  );
}

function SigmaFallback({ nodes, edges, height }) {
  return (
    <div
      style={fallbackStyle(height)}
    >
      <div>
        <h3>Sigma.js Not Available</h3>
        <p>
          {nodes.length} nodes, {edges.length} edges ready to render
        </p>
      </div>
    </div>
  );
}
