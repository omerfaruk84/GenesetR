import React, { useMemo, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart } from "echarts/charts";
import { CanvasRenderer } from "echarts/renderers";
import { GridComponent, LegendComponent, ToolboxComponent, TooltipComponent } from "echarts/components";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { exportToolbox, useChartTheme } from "../../utils/chartTheme";
import { escapeHtml } from "../../utils/escapeHtml";
import { isGainDataset } from "../../utils/perturbationKind";
import styles from "./gene-page.module.scss";

echarts.use([BarChart, GridComponent, LegendComponent, TooltipComponent, ToolboxComponent, CanvasRenderer]);

const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const shortName = (name) => String(name || "").replace(/ Whole Genome/i, " genome-wide");

/**
 * The gene at a glance, above the tables: four numbers and one chart of how
 * many genes its perturbation changes in each dataset (up and down), next to
 * how many perturbations change the gene itself.
 *
 *   summary   answer of /api/v1/genes/{symbol}
 *   selected  id of the dataset whose details are shown further down
 *   onSelect  (dataset id) => void, a bar was clicked
 */
const GeneOverview = ({ summary, selected, onSelect }) => {
  const chart = useChartTheme();
  const { p } = chart;
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  const perturbed = useMemo(() => summary.datasets.filter((d) => d.as_perturbation), [summary]);
  const measured = useMemo(() => summary.datasets.filter((d) => d.as_target), [summary]);
  const threshold = summary.strong_effect_z;

  const facts = useMemo(() => {
    const loss = perturbed.filter((d) => !isGainDataset(d));
    const knockdown = median(loss.map((d) => d.as_perturbation.self_z));
    const strongest = [...perturbed].sort(
      (a, b) =>
        b.as_perturbation.strong_up + b.as_perturbation.strong_down - (a.as_perturbation.strong_up + a.as_perturbation.strong_down)
    )[0];
    const mostRegulated = [...measured].sort(
      (a, b) => b.as_target.strong_up + b.as_target.strong_down - (a.as_target.strong_up + a.as_target.strong_down)
    )[0];
    return { knockdown, strongest, mostRegulated };
  }, [perturbed, measured]);

  const option = useMemo(() => {
    // strongest effect at the top (the category axis is drawn bottom-up)
    const rows = [...perturbed].sort(
      (a, b) =>
        a.as_perturbation.strong_up + a.as_perturbation.strong_down - (b.as_perturbation.strong_up + b.as_perturbation.strong_down)
    );
    const emphasis = (d) => (d.dataset === selected ? { borderColor: p.text, borderWidth: 1.5 } : {});
    return {
      animation: false,
      grid: { left: 8, right: 24, top: 34, bottom: 26, containLabel: true },
      legend: { top: 4, left: 4, itemWidth: 12, itemHeight: 10 },
      toolbox: exportToolbox(p, `${summary.symbol}-genes-changed`),
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (items) => {
          const row = rows[items[0].dataIndex];
          const effect = row.as_perturbation;
          return [
            `<strong>${escapeHtml(row.name || row.dataset)}</strong>`,
            `${effect.strong_up} genes up, ${effect.strong_down} down (|z| ≥ ${threshold})`,
            `${escapeHtml(summary.symbol)} itself: z = ${Number(effect.self_z).toFixed(2)}`,
            "Click for the details of this dataset",
          ].join("<br/>");
        },
      },
      xAxis: {
        type: "value",
        name: `Measured genes with |z| ≥ ${threshold}`,
        nameLocation: "middle",
        nameGap: 24,
        axisLabel: { formatter: (value) => Math.abs(value) },
      },
      yAxis: {
        type: "category",
        data: rows.map((d) => shortName(d.name || d.dataset)),
        axisLabel: { width: 250, overflow: "truncate" },
        axisTick: { show: false },
      },
      series: [
        {
          name: "Go down",
          type: "bar",
          stack: "genes",
          barMaxWidth: 16,
          itemStyle: { color: p.down },
          data: rows.map((d) => ({ value: -d.as_perturbation.strong_down, itemStyle: emphasis(d) })),
        },
        {
          name: "Go up",
          type: "bar",
          stack: "genes",
          barMaxWidth: 16,
          itemStyle: { color: p.up },
          data: rows.map((d) => ({ value: d.as_perturbation.strong_up, itemStyle: emphasis(d) })),
        },
      ],
      _rows: rows.map((d) => d.dataset),
    };
  }, [perturbed, selected, p, summary.symbol, threshold]);

  const events = useMemo(
    () => ({
      click: (params) => {
        const id = option._rows[params.dataIndex];
        if (id && selectRef.current) selectRef.current(id);
      },
    }),
    [option]
  );

  const tiles = [
    {
      label: "Perturbed in",
      value: `${summary.perturbed_in.length} of ${summary.datasets_searched}`,
      note: "datasets",
    },
    {
      label: "Measured in",
      value: `${summary.measured_in.length} of ${summary.datasets_searched}`,
      note: "datasets",
    },
    facts.knockdown !== null && {
      label: "Own mRNA under knock-down",
      value: `z = ${facts.knockdown.toFixed(1)}`,
      note:
        facts.knockdown <= -3
          ? "median: an efficient knock-down"
          : "median: a weak knock-down, read the effects with care",
    },
    facts.strongest && {
      label: "Strongest effect",
      value: `${facts.strongest.as_perturbation.strong_up + facts.strongest.as_perturbation.strong_down} genes`,
      note: `in ${shortName(facts.strongest.name || facts.strongest.dataset)}`,
    },
    !facts.strongest &&
      facts.mostRegulated && {
        label: "Most regulators",
        value: `${facts.mostRegulated.as_target.strong_up + facts.mostRegulated.as_target.strong_down} perturbations`,
        note: `in ${shortName(facts.mostRegulated.name || facts.mostRegulated.dataset)}`,
      },
  ].filter(Boolean);

  return (
    <section className={styles.overview} data-testid="gene-overview" aria-label={`${summary.symbol} at a glance`}>
      <dl className={styles.tiles}>
        {tiles.map((tile) => (
          <div key={tile.label} className={styles.tile}>
            <dt>{tile.label}</dt>
            <dd>
              <strong>{tile.value}</strong>
              <span>{tile.note}</span>
            </dd>
          </div>
        ))}
      </dl>
      {perturbed.length > 0 && (
        <div className={styles.overviewChart}>
          <h3>How many genes change when {summary.symbol} is perturbed</h3>
          <ReactEChartsCore
            echarts={echarts}
            option={option}
            theme={chart.theme}
            notMerge
            onEvents={events}
            style={{ height: Math.max(170, 64 + perturbed.length * 24), width: "100%" }}
          />
        </div>
      )}
    </section>
  );
};

export { GeneOverview };
