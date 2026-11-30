import { TableExportButtons } from "../export-buttons";
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Dialog, DialogTitle, DialogContent } from '@mui/material';
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { MAX_GENES_IN_ADDRESS, tfRegulatorsPath } from "../../utils/regulators";
import { isBroad, useNonspecific } from "../../utils/nonspecific";
import { EnrichmentPanel } from "../local-enrichment";
import { MaterialReactTable } from 'material-react-table';
import ReactEChartsCore from "echarts-for-react/lib/core";
import * as echarts from "echarts/core";
import { HeatmapChart } from "echarts/charts";
import {
  DataZoomComponent,
  GridComponent,
  ToolboxComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import styles from './deregulated-genes.module.scss';
import { isDrugDataset } from "../../utils/perturbationKind";
import { escapeHtml } from "../../utils/escapeHtml";
import { withErrorBoundary } from "../error-boundary";
import { useChartTheme, exportToolbox } from "../../utils/chartTheme";
import { mrtLook, numericColumn } from "../../utils/tableStyle";
import { rgba } from "../../utils/chartStyle";
import { joinKey } from "../../utils/datasetJoin";
import { directionGroupName, directionTone } from "./directions";
import { EmptyState, Notice, Panel, PillTabs, ToolbarButton, uiStyles } from "../ui";

const formatZ = (value) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(3) : "";

// What the heatmap of this page uses (the page may load before any other chart)
echarts.use([HeatmapChart, GridComponent, TooltipComponent, VisualMapComponent, DataZoomComponent, ToolboxComponent, CanvasRenderer]);

// Blue = down, red = up, the page surface in the middle: built from the
// palette (p.down / p.up), so it follows the light and dark theme.
const heatmapColors = (p) => [rgba(p.downRgb, 1), rgba(p.downRgb, 0.45), p.surface, rgba(p.upRgb, 0.45), rgba(p.upRgb, 1)];

const DeregulatedGenes = ({ data, multiDatasetData }) => {
  const navigate = useNavigate();
  const chart = useChartTheme();
  const deregulatedSettings = useSelector((state) => state.settings?.deregulatedGenes);
  const datasetList = useSelector((state) => state.settings?.core?.datasetList);
  // the name of a dataset as the catalog shows it, not its id
  const nameOf = useCallback(
    (id) => (datasetList || []).find((d) => String(d?.id).toLowerCase() === String(id).toLowerCase())?.name || id,
    [datasetList]
  );
  const [activeTab, setActiveTab] = useState("table");
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState({ gene: null, entries: [] });
  const [tableDataset, setTableDataset] = useState(null);

  const explainer = [
    "For each selected perturbation we collect the top N most up- and down-regulated genes beyond the z threshold (scaled to each dataset's spread). A perturbed gene is not counted in its own profile.",
    "Perturbation Count: how many of the selected perturbations included this gene in their top lists.",
    "Frequency: Perturbation Count expressed as a percentage of all analyzed perturbations.",
    "Direction: Effects of these perturbations = how the perturbations change each gene; Perturbations that change these genes = whether a perturbation raises or lowers the listed genes.",
    "Avg Z-Score: average over all appearances. Rows are ordered by count, then by the mean |z|.",
    multiDatasetData
      ? `Select 'All datasets together' in the dataset picker to see genes common across datasets. Rows are joined on the current gene symbol (renamed genes and guide suffixes merge). 'Avg z (scaled)' averages each dataset's mean z after putting it on the scale of ${multiDatasetData?.metadata?.z_scale_reference || "the reference dataset"} ; the direction is up or down only when every dataset agrees, otherwise mixed.`
      : null,
  ].filter(Boolean);

  // initialize selected dataset for table
  useEffect(() => {
    if (multiDatasetData?.datasets) {
      // Keep the current choice only while it still exists in the new result
      setTableDataset((prev) =>
        prev && (prev === "MULTI" || multiDatasetData.datasets[prev]) ? prev : "MULTI"
      );
    } else if (data?.metadata?.dataset) {
      setTableDataset(data.metadata.dataset);
    }
  }, [multiDatasetData, data]);

  // Which result the table shows (derived, no state)
  const { sourceResults, tableDatasetLabel, showHeatmap } = useMemo(() => {
    if (tableDataset === "MULTI") {
      return {
        sourceResults: multiDatasetData?.common_genes || [],
        tableDatasetLabel: "Multi Dataset Aggregate",
        showHeatmap: false,
      };
    }
    if (multiDatasetData?.datasets && tableDataset && multiDatasetData.datasets[tableDataset]) {
      return {
        sourceResults: multiDatasetData.datasets[tableDataset].results || [],
        tableDatasetLabel: tableDataset,
        showHeatmap: true,
      };
    }
    if (data?.results) {
      return {
        sourceResults: data.results,
        tableDatasetLabel: data?.metadata?.dataset || tableDataset || "Selected dataset",
        showHeatmap: true,
      };
    }
    return { sourceResults: null, tableDatasetLabel: "", showHeatmap: true };
  }, [tableDataset, multiDatasetData, data]);

  const shownMeta =
    tableDataset && tableDataset !== "MULTI"
      ? multiDatasetData?.datasets?.[tableDataset]?.metadata || data?.metadata
      : data?.metadata || Object.values(multiDatasetData?.datasets || {})[0]?.metadata;
  const resultMode = shownMeta?.direction_mode || deregulatedSettings?.directionMode || "downstream";
  const isUpstream = resultMode === "upstream";
  // Rows of a drug dataset (upstream) are drug labels: never sent to gene tools
  const shownDatasetIds =
    tableDataset === "MULTI" ? Object.keys(multiDatasetData?.datasets || {}) : [shownMeta?.dataset || tableDataset].filter(Boolean);
  const involvesDrugs = shownDatasetIds.some((id) =>
    isDrugDataset((datasetList || []).find((d) => d?.id === id))
  );
  const geneToolsAllowed = !isUpstream && !involvesDrugs;

  // Warnings of the API: perturbations not found, datasets that failed
  const warnings = useMemo(() => {
    const lines = [];
    const missing = shownMeta?.missing_perturbations;
    if (Array.isArray(missing) && missing.length) {
      lines.push(`Not found in ${shownMeta?.dataset ? nameOf(shownMeta.dataset) : "this dataset"} and left out: ${missing.join(", ")}.`);
    }
    const errors = multiDatasetData?.metadata?.errors || data?.metadata?.errors;
    if (errors && typeof errors === "object") {
      Object.entries(errors).forEach(([ds, message]) => lines.push(`${nameOf(ds)}: ${message}`));
    }
    return lines;
  }, [shownMeta, multiDatasetData, data, nameOf]);

  // Broad-effect perturbations / genes of the datasets on screen (loaded only
  // while the filter is on). Rows are measured genes (effects of the
  // perturbations) or perturbations (perturbations that change the genes).
  const hideBroad = !!deregulatedSettings?.filterBlacklistEnabled;
  const broad = useNonspecific(shownDatasetIds, hideBroad);

  // Table rows, recomputed when the result, the broad-effect lists (loaded
  // asynchronously) or the filter change.
  const tableData = useMemo(() => {
    if (!sourceResults) return [];
    const broadSet = isUpstream ? broad.perturbations : broad.genes;
    const passesFilter = (label) => !hideBroad || !isBroad(label, broadSet);

    return sourceResults
      .map((gene, index) => {
        const avg = Number(gene.avg_z_score);
        const symbol = gene.gene_symbol || gene.gene;
        return {
          id: index,
          gene: symbol,
          key: gene.key || joinKey(symbol),
          // Kept numeric so the column sorts numerically; formatted in the cell.
          avgZScore: Number.isFinite(avg) ? avg : 0,
          frequency: gene.frequency || 0,
          direction: gene.direction_label || gene.direction || 'N/A',
          directionKey: gene.direction,
          contributingDatasets: gene.datasets && typeof gene.datasets === "object" ? Object.keys(gene.datasets) : null,
          perturbationCount: gene.perturbation_count || 0,
          datasetCount: gene.dataset_count || 0,
        };
      })
      .filter((row) => passesFilter(row.gene));
  }, [sourceResults, broad, isUpstream, hideBroad]);

  // The heatmap tab does not exist for the multi-dataset aggregate.
  useEffect(() => {
    if (!showHeatmap && activeTab === "heatmap") {
      setActiveTab("table");
    }
  }, [showHeatmap, activeTab]);

  // The heatmap computed with the result of the dataset on screen
  const heatmapData = useMemo(() => {
    if (!tableDataset || tableDataset === "MULTI") return null;
    const usable = (payload) =>
      payload && payload.genes && payload.perturbations && payload.matrix ? payload : null;
    const fromMulti = multiDatasetData?.datasets?.[tableDataset]?.heatmap_data;
    if (fromMulti) return usable(fromMulti);
    if (data?.metadata?.dataset === tableDataset || !multiDatasetData?.datasets) return usable(data?.heatmap_data);
    return null;
  }, [data, multiDatasetData, tableDataset]);

  // ECharts option of the heatmap; rebuilt when the theme changes
  const heatmapOption = useMemo(() => {
    if (!heatmapData) return null;
    const p = chart.p;

    // Symmetric colour scale that follows the data (a fixed -5..5 range
    // washed out datasets with small z-scores and saturated large ones).
    let maxAbs = 0;
    heatmapData.matrix.forEach((row) => {
      (row || []).forEach((value) => {
        const magnitude = Math.abs(Number(value));
        if (Number.isFinite(magnitude) && magnitude > maxAbs) maxAbs = magnitude;
      });
    });
    const scaleLimit = Math.min(Math.max(Math.ceil(maxAbs), 1), 10);
    const manyColumns = heatmapData.perturbations.length > 40;
    const manyRows = heatmapData.genes.length > 40;

    return {
      tooltip: {
        position: 'top',
        formatter: (params) => {
          const perturbation = heatmapData.perturbations[params.value[0]];
          const gene = heatmapData.genes[params.value[1]];
          const zScore = params.value[2];
          return `<b>${escapeHtml(gene)}</b><br/>Perturbation: ${escapeHtml(perturbation)}<br/>Z-score: ${formatZ(zScore) || "n/a"}`;
        }
      },
      grid: {
        left: 16,
        right: manyRows ? 40 : 24,
        top: 64,
        bottom: manyColumns ? 34 : 12,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: heatmapData.perturbations,
        axisTick: { show: false },
        axisLine: { show: false },
        splitLine: { show: false },
        axisLabel: {
          interval: manyColumns ? 'auto' : 0,
          rotate: 45,
          fontSize: 11
        }
      },
      yAxis: {
        type: 'category',
        data: heatmapData.genes,
        axisTick: { show: false },
        axisLine: { show: false },
        splitLine: { show: false },
        axisLabel: {
          fontSize: 11
        }
      },
      visualMap: {
        min: -scaleLimit,
        max: scaleLimit,
        text: ['up', 'z-score:  down'],
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        top: 8,
        itemWidth: 12,
        itemHeight: 160,
        precision: 1,
        inRange: {
          color: heatmapColors(p)
        }
      },
      toolbox: exportToolbox(p, "genesetr-deregulated-genes"),
      dataZoom: [
        ...(manyColumns ? [{ type: 'inside', xAxisIndex: 0 }, { type: 'slider', xAxisIndex: 0, height: 14, bottom: 6 }] : []),
        ...(manyRows ? [{ type: 'inside', yAxisIndex: 0 }, { type: 'slider', yAxisIndex: 0, width: 14, right: 8 }] : []),
      ],
      series: [{
        name: 'Z-Score',
        type: 'heatmap',
        data: heatmapData.matrix.flatMap((row, i) =>
          row.map((value, j) => [j, i, value])
        ),
        itemStyle: { borderColor: p.bg, borderWidth: manyColumns || manyRows ? 0 : 1 },
        emphasis: {
          itemStyle: {
            borderColor: p.text,
            borderWidth: 1,
          }
        }
      }]
    };
  }, [heatmapData, chart.p]);

  const enrichmentGeneLists = useMemo(() => {
    if (!tableData || tableData.length === 0) return null;
    const takeNames = (arr, n) =>
      arr
        .slice(0, n)
        .map((g) => g.gene)
        .filter(Boolean)
        .join(",");

    // Group genes by direction label
    const groups = {
      "Upstream Positive": [],
      "Upstream Negative": [],
      "Downstream Positive": [],
      "Downstream Negative": [],
    };

    const sortedGenes = [...tableData].sort(
      (a, b) => (b.perturbationCount || 0) - (a.perturbationCount || 0)
    );

    // Exact directions, not substrings: mixed rows go to no list
    sortedGenes.forEach((g) => {
      const group = directionGroupName(g, resultMode);
      if (group) groups[group].push(g);
    });

    const lists = {};
    Object.entries(groups).forEach(([name, genes]) => {
      if (genes.length) {
        lists[`${name} (Top 20)`] = takeNames(genes, 20);
        lists[`${name} (Top 50)`] = takeNames(genes, 50);
      }
    });

    return Object.keys(lists).length ? lists : null;
  }, [tableData, resultMode]);

  // Genes the perturbations raise and lower, for the "TF regulators" page.
  // Only for downstream results: upstream rows are regulators, not targets.
  const signatureLists = useMemo(() => {
    const up = [];
    const down = [];
    [...tableData]
      .sort((a, b) => (b.perturbationCount || 0) - (a.perturbationCount || 0))
      .forEach((row) => {
        const group = directionGroupName(row, resultMode);
        if (group === "Downstream Negative") down.push(row.gene);
        else if (group === "Downstream Positive") up.push(row.gene);
      });
    return { up, down };
  }, [tableData, resultMode]);

  const baseColumns = [
    {
      accessorKey: 'gene',
      header: 'Gene Symbol',
      size: 150,
      Cell: ({ cell }) => <span style={{ fontWeight: 600 }}>{cell.getValue()}</span>,
    },
    {
      accessorKey: 'avgZScore',
      header: tableDataset === "MULTI" ? 'Avg z (scaled)' : 'Avg Z-Score',
      size: 120,
      sortingFn: 'basic', // numeric
      ...numericColumn,
      Cell: ({ cell }) => {
        const value = cell.getValue();
        const color = value > 0 ? "var(--gs-up)" : value < 0 ? "var(--gs-down)" : undefined;
        return <span style={{ color, fontWeight: 600 }}>{formatZ(value)}</span>;
      },
    },
    {
      accessorKey: 'frequency',
      header: 'Frequency',
      size: 100,
      ...numericColumn,
    },
    {
      accessorKey: 'direction',
      header: 'Direction',
      size: 160,
      Cell: ({ cell, row }) => {
        const tone = directionTone(row.original);
        return (
          <span className={tone === "up" ? styles.directionUp : tone === "down" ? styles.directionDown : undefined}>
            {cell.getValue()}
          </span>
        );
      },
    },
    {
      accessorKey: 'perturbationCount',
      header: 'Perturbation Count',
      size: 150,
      ...numericColumn,
    },
  ];

  const tableColumns = tableDataset === "MULTI"
    ? [
        ...baseColumns,
        {
          accessorKey: 'datasetCount',
          header: '#Datasets',
          size: 100,
          ...numericColumn,
        },
      ]
    : baseColumns;

  // The perturbations behind a row, from the dataset(s) the table shows:
  // the one dataset, or (Multi) the datasets where the gene passed.
  const openDetailForGene = (row) => {
    const geneSymbol = row?.gene;
    const key = row?.key || joinKey(geneSymbol);
    const matches = (g) => (g.key || joinKey(g.gene_symbol || g.gene)) === key;
    const entries = [];
    const collect = (datasetName, results) => {
      const found = (results || []).find(matches);
      (found?.contributing_perturbations || []).forEach((c) =>
        entries.push({
          dataset: datasetName,
          perturbation: c.perturbation,
          direction: c.direction,
          z_score: c.z_score,
        })
      );
    };

    if (multiDatasetData?.datasets) {
      const shown =
        tableDataset === "MULTI"
          ? row?.contributingDatasets || Object.keys(multiDatasetData.datasets)
          : [tableDataset];
      shown.forEach((datasetId) => collect(datasetId, multiDatasetData.datasets[datasetId]?.results));
    } else if (data?.results?.length) {
      collect(data?.metadata?.dataset || "Selected dataset", data.results);
    }

    // deduplicate entries by dataset+perturbation+direction
    const seen = new Set();
    const uniqueEntries = [];
    entries.forEach((e) => {
      const key = `${e.dataset}__${e.perturbation}__${e.direction}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueEntries.push(e);
      }
    });

    setDetailData({ gene: geneSymbol, entries: uniqueEntries });
    setDetailOpen(true);
  };

  const look = mrtLook({
    pageSize: 50,
    maxHeight: 'calc(100vh - 330px)',
    initialState: {
      sorting: [{ id: tableDataset === "MULTI" ? 'datasetCount' : 'perturbationCount', desc: true }],
    },
  });

  return (
    <div className={styles.container}>
      <details className={styles.explainer}>
        <summary className={styles.explainerTitle}>How these metrics are calculated</summary>
        <ul>
          {explainer.map((line, idx) => (
            <li key={idx}>{line}</li>
          ))}
        </ul>
      </details>

      <div className={styles.tabRow}>
        <PillTabs
          name="deregulated-view"
          label="View"
          value={activeTab}
          options={[{ value: "table", label: "Table" }, ...(showHeatmap ? [{ value: "heatmap", label: "Heatmap" }] : [])]}
          onChange={(event) => setActiveTab(event.target.value)}
        />
        {(activeTab === "table" || activeTab === "heatmap") && (
          <div className={styles.datasetSelector}>
            <label htmlFor="datasetSelect" title='Choose the dataset to show; select "Multi" for genes common to all datasets'>
              Dataset
            </label>
            <select
              id="datasetSelect"
              value={tableDataset || ""}
              onChange={(e) => setTableDataset(e.target.value)}
            >
              {multiDatasetData?.datasets && <option value="MULTI">All datasets together</option>}
              {multiDatasetData?.datasets
                ? Object.keys(multiDatasetData.datasets).map((ds) => (
                    <option key={ds} value={ds}>{nameOf(ds)}</option>
                  ))
                : data?.metadata?.dataset
                  ? <option value={data.metadata.dataset}>{nameOf(data.metadata.dataset)}</option>
                  : null}
            </select>
          </div>
        )}
      </div>

      {warnings.length > 0 && (
        <Notice kind="warning">
          {warnings.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </Notice>
      )}

      <div className={styles.tabBody}>
        {activeTab === "table" && (
          <div className={styles.tableContainer}>
            {multiDatasetData?.datasets && (
              <div className={styles.datasetBadge}>Showing results for: <strong>{tableDatasetLabel}</strong></div>
            )}
            {tableData.length > 0 ? (
              <>
                <MaterialReactTable
                  // A new table per dataset view: the default sort column differs
                  // between "Multi" and a single dataset and only applies on mount.
                  key={tableDataset}
                  columns={tableColumns}
                  data={tableData}
                  {...look}
                  renderTopToolbarCustomActions={({ table }) => (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <TableExportButtons
                        filename="genesetr-deregulated-genes"
                        columns={tableColumns}
                        rows={() => table.getPrePaginationRowModel().rows.map((row) => row.original)}
                      />
                      {geneToolsAllowed && signatureLists.up.length + signatureLists.down.length >= 3 && (
                        <ToolbarButton
                          size="sm"
                          title={`Find transcription factors that switch these genes on or off (${Math.min(signatureLists.up.length, MAX_GENES_IN_ADDRESS)} up, ${Math.min(signatureLists.down.length, MAX_GENES_IN_ADDRESS)} down; of longer lists the genes shared by most perturbations)`}
                          onClick={() => navigate(tfRegulatorsPath({ ...signatureLists, run: true }))}
                        >
                          TF regulators of these genes
                        </ToolbarButton>
                      )}
                    </span>
                  )}
                  enableSorting
                  enablePagination
                  muiTableBodyRowProps={({ row }) => ({
                    onClick: () => openDetailForGene(row.original),
                    title: "Show the perturbations behind this gene",
                    sx: { ...look.muiTableBodyRowProps.sx, cursor: 'pointer' },
                  })}
                />
                {geneToolsAllowed && enrichmentGeneLists && Object.keys(enrichmentGeneLists).length > 0 && (
                  <div style={{ marginTop: "14px" }}>
                    <EnrichmentPanel genesets={enrichmentGeneLists} />
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                title="No gene passes the settings"
                hint={
                  sourceResults && sourceResults.length > 0
                    ? "Every row was hidden by the broad-effect filter (Advanced in the sidebar)."
                    : tableDataset === "MULTI"
                    ? `No gene passed in at least ${multiDatasetData?.metadata?.min_datasets ?? 2} datasets. Lower "Min datasets", the z threshold or the minimum number of perturbations.`
                    : shownMeta && Array.isArray(shownMeta.perturbations_analyzed) && shownMeta.perturbations_analyzed.length === 0
                    ? "None of the listed perturbations is in this dataset."
                    : `No gene passed |z| ≥ ${shownMeta?.z_score_threshold_applied ?? shownMeta?.z_score_threshold ?? "?"} (this dataset's scale) in at least ${shownMeta?.min_perturbations_applied ?? "?"} perturbations${shownMeta?.require_same_direction ? " in the same direction" : ""}. Lower the z threshold or the minimum number of perturbations.`
                }
              />
            )}
          </div>
        )}

        {activeTab === "heatmap" && showHeatmap && (
          <Panel
            title="Z-scores of the deregulated genes"
            subtitle={tableDatasetLabel}
            flush
          >
            {heatmapOption ? (
              <ReactEChartsCore
                echarts={echarts}
                option={heatmapOption}
                theme={chart.theme}
                // A smaller heatmap must not inherit the sliders of the previous one
                notMerge={true}
                style={{ height: 'calc(100vh - 300px)', minHeight: 420, width: '100%' }}
                opts={{ renderer: 'canvas' }}
              />
            ) : (
              <EmptyState
                title="Nothing to draw: no gene passes the settings"
                hint="No gene passed the thresholds in this dataset."
              />
            )}
          </Panel>
        )}
      </div>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>
          {detailData.gene ? `Contributing perturbations for ${detailData.gene}` : "No gene selected"}
        </DialogTitle>
        <DialogContent dividers>
          {detailData.entries.length === 0 && (
            <p className={uiStyles.muted}>No contributing perturbations were recorded for this gene.</p>
          )}
          {detailData.entries.length > 0 && (
            <div className={uiStyles.tableScroll} style={{ maxHeight: "60vh" }}>
              <table className={uiStyles.table}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Perturbation</th>
                    <th>Dataset</th>
                    <th>Direction</th>
                    <th className={uiStyles.num}>Z-Score</th>
                  </tr>
                </thead>
                <tbody>
                  {detailData.entries.map((entry, idx) => {
                    const z = Number(entry.z_score);
                    return (
                      <tr key={`${entry.dataset}-${entry.perturbation}-${idx}`}>
                        <td>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{entry.perturbation}</td>
                        <td>{entry.dataset}</td>
                        <td>{entry.direction}</td>
                        <td
                          className={uiStyles.num}
                          style={{ color: z > 0 ? "var(--gs-up)" : z < 0 ? "var(--gs-down)" : undefined, fontWeight: 600 }}
                        >
                          {entry.z_score?.toFixed ? entry.z_score.toFixed(3) : entry.z_score}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const SafeDeregulatedGenes = withErrorBoundary(DeregulatedGenes, {
  label: "Deregulated genes",
  resetKeys: (props) => [props.data, props.multiDatasetData],
});

export { SafeDeregulatedGenes as DeregulatedGenes };
