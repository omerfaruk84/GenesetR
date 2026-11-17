import React, { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts/core";
import { BarChart } from "echarts/charts";
import { GridComponent, ToolboxComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { saveImageFeature, useChartTheme } from "../../utils/chartTheme";
import { escapeHtml } from "../../utils/escapeHtml";
import { formatQ } from "../../utils/integrated";
import { pdfToolboxFeature, svgToolboxFeature } from "../../utils/exporters";
import { ChartLegend } from "../ui";
import { LIBRARY_ORDER, negLog10 } from "./enrichment-utils";

echarts.use([BarChart, GridComponent, TooltipComponent, ToolboxComponent, CanvasRenderer]);

const BAR_HEIGHT = 22;
const CHAR_WIDTH = 6.3; // average width of a character of the 11.5 px axis labels

const clip = (text, max) => (text.length <= max ? text : `${text.slice(0, Math.max(8, max - 1)).trimEnd()}…`);

/** Width of an element, followed as it changes. */
const useWidth = () => {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    setWidth(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
};

/** Colour of a library: the same in every block of the site. */
const libraryColor = (p, libraryId) => {
  const index = LIBRARY_ORDER.indexOf(libraryId);
  return p.series[(index < 0 ? LIBRARY_ORDER.length : index) % p.series.length];
};

/**
 * The most significant sets as horizontal bars of −log10 q, each labelled
 * with its library and coloured by it.
 *   rows      rows of `enrichmentRows`, most significant first
 *   filename  base name of the saved images
 */
const EnrichmentChart = ({ rows, filename = "genesetr-enrichment", onHover }) => {
  const chart = useChartTheme();
  const { p } = chart;
  const [ref, width] = useWidth();
  const labelWidth = Math.max(140, Math.min(340, Math.round((width || 600) * 0.48)));

  const option = useMemo(() => {
    // the first row at the top
    const shown = rows.slice().reverse();
    return {
      animation: false,
      grid: { left: 8, right: 56, top: 8, bottom: 40, containLabel: true },
      toolbox: {
        right: 0,
        bottom: 0,
        itemSize: 13,
        feature: {
          saveAsImage: saveImageFeature(p, filename),
          mySvg: svgToolboxFeature(filename),
          myPdf: pdfToolboxFeature(filename),
        },
      },
      tooltip: {
        trigger: "item",
        confine: true,
        formatter: (params) => {
          const row = shown[params.dataIndex];
          if (!row) return "";
          const genes = row.genes.length > 24 ? `${row.genes.slice(0, 24).join(", ")}, …` : row.genes.join(", ");
          return (
            `<div style="max-width:340px;white-space:normal"><strong>${escapeHtml(row.set)}</strong><br/>` +
            `${escapeHtml(row.libraryName)}<br/>` +
            `q ${escapeHtml(formatQ(row.q))} · ${row.overlap} of ${row.setSize} genes · fold ${escapeHtml(row.fold)}<br/>` +
            `<span style="opacity:.8">${escapeHtml(genes)}</span></div>`
          );
        },
      },
      xAxis: {
        type: "value",
        name: "−log10 q",
        nameLocation: "middle",
        nameGap: 24,
        min: 0,
        splitLine: { show: true },
      },
      yAxis: {
        type: "category",
        // the set name is shortened, never the library
        data: shown.map((row) => `${clip(row.name, Math.floor(labelWidth / CHAR_WIDTH) - row.library.length - 3)} · ${row.library}`),
        axisTick: { show: false },
        axisLabel: { width: labelWidth, overflow: "truncate", fontSize: 11.5, color: p.text },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 16,
          data: shown.map((row) => ({
            value: Number(negLog10(row.q).toFixed(2)),
            itemStyle: { color: libraryColor(p, row.libraryId), borderRadius: [0, 2, 2, 0] },
          })),
          label: {
            show: true,
            position: "right",
            fontSize: 11,
            color: p.muted,
            formatter: (params) => {
              const row = shown[params.dataIndex];
              return row ? `${row.overlap}/${row.setSize}` : "";
            },
          },
        },
      ],
    };
  }, [rows, p, labelWidth, filename]);

  const events = useMemo(
    () =>
      onHover
        ? {
            mouseover: (params) => {
              const row = rows[rows.length - 1 - params.dataIndex];
              if (row) onHover(row.genes);
            },
            mouseout: () => onHover(null),
          }
        : undefined,
    [rows, onHover]
  );

  const libraries = [];
  rows.forEach((row) => {
    if (!libraries.some((entry) => entry.id === row.libraryId)) {
      libraries.push({ id: row.libraryId, label: row.library, color: libraryColor(p, row.libraryId) });
    }
  });

  return (
    <div ref={ref} data-testid="enrichment-chart">
      <ReactEChartsCore
        echarts={echarts}
        theme={chart.theme}
        option={option}
        notMerge
        lazyUpdate
        onEvents={events}
        style={{ height: rows.length * BAR_HEIGHT + 64, width: "100%" }}
      />
      <ChartLegend
        items={libraries.map((entry) => ({ label: entry.label, color: entry.color }))}
        note="bar: −log10 q (BH within each library); label: genes of the list in the set / set size"
        label="Libraries"
      />
    </div>
  );
};

export default EnrichmentChart;
