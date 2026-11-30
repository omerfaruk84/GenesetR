import React, { useEffect, useMemo, useRef } from "react";
import * as echarts from "echarts/core";
import { ScatterChart } from "echarts/charts";
import { CanvasRenderer } from "echarts/renderers";
import { DataZoomComponent, GridComponent, ToolboxComponent, TooltipComponent } from "echarts/components";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { mapColorGroups, mapExtent, moduleColor, modulePoints, moduleSeries } from "../../utils/atlas";
import { rgba } from "../../utils/chartStyle";
import { exportToolbox, haloLabel, useChartTheme } from "../../utils/chartTheme";
import { escapeHtml } from "../../utils/escapeHtml";

echarts.use([ScatterChart, GridComponent, TooltipComponent, ToolboxComponent, DataZoomComponent, CanvasRenderer]);

/**
 * One map of the atlas as a scatter chart. The points are grouped into one
 * series per colour (the palette repeats over the modules), so no point
 * carries a style of its own; the members of the chosen module, the
 * highlighted genes and the chosen gene are drawn again on top.
 *
 *   map          answer of `/atlas/map/{axis}` (column arrays)
 *   geneIndex    index of the chosen gene, or -1
 *   moduleId     chosen module, or 0
 *   view         { x: [from, to], y: [from, to] } to show; a new object moves the chart there
 *   onPick       (index) => void, a point was clicked
 *   understudied { noGo, placeholder } (points) to highlight, or null
 *   listed       points of a gene list to highlight
 * While genes are highlighted the other points fade.
 */
const NO_POINTS = [];
const LIST_LABELS = 60;
// Names written on the map: the largest modules that are named after a gene set
const MODULE_LABELS = 24;
const LABEL_LENGTH = 30;

const middle = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/** [[x, y, name]] at the centre of the largest named modules of a map. */
const moduleLabelPoints = (map) => {
  const members = {};
  (map.module || []).forEach((id, index) => {
    if (!id) return;
    (members[id] = members[id] || []).push(index);
  });
  return (map.modules || [])
    .filter((entry) => entry.name && entry.named !== false && !entry.name.includes(" / ") && members[entry.id]?.length >= 8)
    .sort((a, b) => members[b.id].length - members[a.id].length)
    .slice(0, MODULE_LABELS)
    .map((entry) => {
      // "M2: mitochondrial translation" -> "mitochondrial translation"
      const full = entry.name.replace(/^M\d+:\s*/, "");
      const name = full.length > LABEL_LENGTH ? `${full.slice(0, LABEL_LENGTH - 1)}…` : full;
      return [middle(members[entry.id].map((i) => map.x[i])), middle(members[entry.id].map((i) => map.y[i])), name, entry.id];
    });
};

const AtlasMap = ({ map, geneIndex = -1, moduleId = 0, view = null, onPick, height = 600, understudied = null, listed = NO_POINTS }) => {
  const chart = useChartTheme();
  const { p } = chart;
  const chartRef = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  const colors = useMemo(() => moduleSeries(p.series), [p.series]);
  const groups = useMemo(() => mapColorGroups(map, colors.length), [map, colors.length]);
  const whole = useMemo(() => mapExtent(map), [map]);
  const moduleNames = useMemo(() => {
    const names = {};
    (map.modules || []).forEach((entry) => {
      names[entry.id] = entry.name;
    });
    return names;
  }, [map]);
  const placeholders = useMemo(() => new Set(map.placeholder || []), [map]);
  const labelPoints = useMemo(() => moduleLabelPoints(map), [map]);

  const option = useMemo(() => {
    const none = rgba(p.otherRgb, 1);
    const highlighted = !!understudied || listed.length > 0;
    const dimmed = moduleId > 0 || highlighted;
    const background = groups.map((data, index) => ({
      id: `colour-${index}`,
      type: "scatter",
      data,
      symbolSize: 5,
      itemStyle: { color: index === 0 ? none : colors[index - 1], opacity: highlighted ? 0.16 : dimmed ? 0.28 : 0.78 },
      emphasis: { scale: 1.8, itemStyle: { opacity: 1 } },
      // only maps much larger than the present ones switch to the batched renderer
      large: true,
      largeThreshold: 4000,
      progressive: 3000,
      progressiveThreshold: 8000,
      z: 2,
    }));
    const members = {
      id: "module",
      type: "scatter",
      data: modulePoints(map, moduleId),
      symbolSize: 8,
      itemStyle: { color: moduleColor(moduleId, colors, none), borderColor: p.text, borderWidth: 0.6, opacity: 1 },
      emphasis: { scale: 1.4 },
      z: 3,
    };
    // understudied genes: a dot for no GO term, a ring for a placeholder name (a gene can have both)
    const noGo = {
      id: "no-go",
      type: "scatter",
      data: understudied?.noGo || NO_POINTS,
      symbolSize: 7,
      itemStyle: { color: rgba(p.upRgb, 1), borderColor: p.bg, borderWidth: 0.6, opacity: 1 },
      emphasis: { scale: 1.5 },
      z: 4,
    };
    const placeholder = {
      id: "placeholder",
      type: "scatter",
      data: understudied?.placeholder || NO_POINTS,
      symbolSize: 13,
      itemStyle: { color: "transparent", borderColor: rgba(p.downRgb, 1), borderWidth: 2.2, opacity: 1 },
      emphasis: { scale: 1.3 },
      z: 4,
    };
    const list = {
      id: "list",
      type: "scatter",
      data: listed,
      symbolSize: 10,
      itemStyle: { color: p.text, borderColor: p.bg, borderWidth: 1.2, opacity: 1 },
      label: haloLabel(p, {
        show: listed.length <= LIST_LABELS,
        position: "top",
        distance: 4,
        fontSize: 11,
        formatter: (params) => map.symbols[params.data[2]],
      }),
      labelLayout: { hideOverlap: true },
      emphasis: { scale: 1.4 },
      z: 4,
    };
    const gene = {
      id: "gene",
      type: "scatter",
      data: geneIndex >= 0 ? [[map.x[geneIndex], map.y[geneIndex], geneIndex]] : [],
      symbolSize: 16,
      itemStyle: { color: rgba(p.highlightRgb, 1), borderColor: p.bg, borderWidth: 2, opacity: 1 },
      label: haloLabel(p, {
        show: true,
        position: "top",
        distance: 6,
        fontSize: 13,
        fontWeight: 600,
        formatter: (params) => map.symbols[params.data[2]],
      }),
      z: 5,
    };
    // names of the largest modules, while nothing else is highlighted
    const names = {
      id: "module-names",
      type: "scatter",
      data: dimmed || geneIndex >= 0 ? NO_POINTS : labelPoints,
      symbolSize: 2,
      silent: true,
      // an invisible point that carries the name (an opacity of 0 would hide the name too)
      itemStyle: { color: "transparent" },
      label: haloLabel(p, {
        show: true,
        position: "inside",
        fontSize: 11,
        fontWeight: 600,
        formatter: (params) => params.data[2],
      }),
      labelLayout: { hideOverlap: true },
      tooltip: { show: false },
      z: 6,
    };
    const hidden = { show: false, type: "value", scale: true };
    return {
      animation: false,
      grid: { left: 4, right: 4, top: 4, bottom: 4 },
      toolbox: exportToolbox(p, "genesetr-function-atlas-map"),
      xAxis: { ...hidden, min: whole.x[0], max: whole.x[1] },
      yAxis: { ...hidden, min: whole.y[0], max: whole.y[1] },
      tooltip: {
        trigger: "item",
        formatter: (params) => {
          const index = params.data?.[2];
          if (typeof index !== "number") return "";
          const name = moduleNames[map.module[index]];
          const terms = map.annotations?.[index];
          const known = [
            typeof terms === "number" ? (terms === 0 ? "No GO term" : `${terms} GO term${terms === 1 ? "" : "s"}`) : "",
            placeholders.has(index) ? "placeholder name" : "",
          ].filter(Boolean);
          return [`<strong>${escapeHtml(map.symbols[index])}</strong>`, escapeHtml(name || "No module"), known.join(", ")]
            .filter(Boolean)
            .join("<br/>");
        },
      },
      dataZoom: [
        { id: "zoom-x", type: "inside", xAxisIndex: 0, filterMode: "none" },
        { id: "zoom-y", type: "inside", yAxisIndex: 0, filterMode: "none" },
      ],
      series: [...background, members, noGo, placeholder, list, gene, names],
    };
  }, [map, groups, colors, whole, moduleNames, placeholders, labelPoints, moduleId, geneIndex, understudied, listed, p]);

  // The chart is rebuilt when the events object changes: keep it the same
  const events = useMemo(
    () => ({
      click: (params) => {
        const index = params?.data?.[2];
        if (typeof index === "number" && pickRef.current) pickRef.current(index);
      },
    }),
    []
  );

  // Move to the requested part of the map. The zoom is not part of the option,
  // so that redrawing (another module, another gene) keeps where the user is.
  useEffect(() => {
    const instance = chartRef.current?.getEchartsInstance?.();
    if (!instance || !view) return;
    instance.dispatchAction({ type: "dataZoom", dataZoomId: "zoom-x", startValue: view.x[0], endValue: view.x[1] });
    instance.dispatchAction({ type: "dataZoom", dataZoomId: "zoom-y", startValue: view.y[0], endValue: view.y[1] });
  }, [view, chart.theme]);

  return (
    <ReactEChartsCore
      ref={chartRef}
      echarts={echarts}
      theme={chart.theme}
      option={option}
      onEvents={events}
      style={{ height, width: "100%" }}
    />
  );
};

export { AtlasMap };
