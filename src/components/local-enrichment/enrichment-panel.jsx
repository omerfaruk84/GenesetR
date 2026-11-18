import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@oliasoft-open-source/react-ui-library";
import { FaExternalLinkAlt } from "react-icons/fa";
import { fetchLocalEnrichment } from "../../store/api/enrichment";
import {
  drugLabelsIdOf,
  drugLabelsReadiness,
  hasActiveDrugDatasets,
  isDrugLabel,
  retryDrugLabels,
  useDrugLabelsVersion,
} from "../../utils/drugLabels";
import { isDrugDataset } from "../../utils/perturbationKind";
import { formatQ } from "../../utils/integrated";
import { withErrorBoundary } from "../error-boundary";
import { TableExportButtons } from "../export-buttons";
import { SendToMenu } from "../send-to";
import { Notice, Panel, ToolbarButton, uiStyles } from "../ui";
import EnrichmentChart from "./enrichment-chart";
import {
  EXPORT_COLUMNS,
  drugGuard,
  exportRows,
  filterAndSort,
  enrichmentRows,
  libraryLabel,
  librarySummary,
  limitNotice,
  listGenes,
  listOptions,
  openInEnrichr,
} from "./enrichment-utils";
import styles from "./local-enrichment.module.scss";

const TOP_N = 50; // sets per library
const CHART_ROWS = 15;
const MAX_Q = 0.05;

const SORTABLE = [
  { id: "name", label: "Gene set" },
  { id: "library", label: "Library" },
  { id: "overlap", label: "Overlap", num: true, desc: true, title: "Genes of the list in the set / genes of the set in the background" },
  { id: "fold", label: "Fold", num: true, desc: true, title: "Observed overlap divided by the overlap expected by chance" },
  { id: "q", label: "q", num: true, title: "p-value of the hypergeometric test, Benjamini-Hochberg corrected within the library" },
];

/**
 * Enrichment of a gene list, computed by the API (Hallmark, Reactome, GO BP
 * and CORUM; hypergeometric test, BH q per library). No list leaves the site
 * unless the user clicks "Open in Enrichr".
 *
 *   genesets         { name: genes } (text or array); with several lists a
 *                    chooser picks one (e.g. up and down)
 *   background       optional genes the lists were drawn from; tested against
 *                    by default, with a switch back to the server's background
 *   backgroundLabel  what the background is ("heatmap rows")
 *   onTermHover      called with a set's genes while it is hovered, null after
 *   title            heading of the panel
 *   filename         base name of exported files
 */
const EnrichmentPanelBody = ({
  genesets,
  background = null,
  backgroundLabel = "analysed genes",
  onTermHover = null,
  title = "Enrichment",
  filename = "genesetr-enrichment",
}) => {
  // Lists are compared by content, so a new but identical object does not restart a request
  const optionsKey = JSON.stringify(
    Object.entries(genesets && typeof genesets === "object" ? genesets : {}).map(([name, genes]) => [name, String(genes)])
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const options = useMemo(() => listOptions(genesets), [optionsKey]);
  const { lists } = options;
  const notice = limitNotice(options);

  const [selected, setSelected] = useState("");
  const current = lists.find((list) => list.id === selected) || lists[0] || null;

  const ownBackground = useMemo(() => (Array.isArray(background) ? listGenes(background) : []), [background]);
  const hasBackground = ownBackground.length > 0;
  const [useOwnBackground, setUseOwnBackground] = useState(true);
  const activeBackground = hasBackground && useOwnBackground ? ownBackground : null;

  const [chosen, setChosen] = useState(null); // library ids; null = all
  const [state, setState] = useState({ status: "idle", result: null, error: "" });
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("q");
  const [enrichrBusy, setEnrichrBusy] = useState(false);
  const cache = useRef(new Map());

  const genesKey = current ? current.genes.join(",") : "";
  const backgroundKey = activeBackground ? activeBackground.join(",") : "";

  useEffect(() => {
    if (!genesKey) {
      setState({ status: "idle", result: null, error: "" });
      return undefined;
    }
    const key = `${genesKey}|${backgroundKey}`;
    const hit = cache.current.get(key);
    if (hit) {
      setState({ status: "done", result: hit, error: "" });
      return undefined;
    }
    const controller = new AbortController();
    setState((previous) => ({ ...previous, status: "loading", error: "" }));
    fetchLocalEnrichment({
      genes: genesKey.split(","),
      background: backgroundKey ? backgroundKey.split(",") : undefined,
      topN: TOP_N,
      maxQ: MAX_Q,
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted) return;
        cache.current.set(key, result);
        setState({ status: "done", result, error: "" });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", result: null, error: error?.message || "The enrichment failed" });
      });
    return () => controller.abort();
  }, [genesKey, backgroundKey]);

  const { result } = state;
  const libraries = Object.entries(result?.libraries || {});
  const active = chosen || libraries.map(([id]) => id);
  const rows = useMemo(() => enrichmentRows(result, chosen || undefined), [result, chosen]);
  const tableRows = useMemo(() => filterAndSort(rows, { filter, sort }), [rows, filter, sort]);

  const toggleLibrary = (id) => {
    const all = libraries.map(([key]) => key);
    const now = new Set(chosen || all);
    if (now.has(id)) now.delete(id);
    else now.add(id);
    setChosen(all.filter((key) => now.has(key)));
  };

  const enrichr = async () => {
    if (!current) return;
    setEnrichrBusy(true);
    try {
      await openInEnrichr(current.genes, `GeneSetR: ${current.id}`);
    } catch (error) {
      toast({
        message: { type: "Error", icon: true, heading: "Enrichr", content: `Enrichr could not be reached. ${error?.message || ""}` },
        autoClose: 4000,
      });
    } finally {
      setEnrichrBusy(false);
    }
  };

  // Each library has its own universe (the background genes it annotates)
  const perLibrary = librarySummary(result, active);
  const tested = perLibrary.reduce((sum, entry) => sum + entry.tested, 0);
  const sameUniverse =
    perLibrary.length > 0 &&
    perLibrary.every((e) => e.queryGenes === perLibrary[0].queryGenes && e.background === perLibrary[0].background);
  const backgroundText = activeBackground
    ? `the ${backgroundLabel}`
    : result?.backgroundSource === "integrated datasets"
    ? "the genes measured in the integrated datasets"
    : "the genes of the libraries";

  return (
    <Panel
      title={title}
      subtitle="computed by GeneSetR"
      className={styles.panel}
      data-testid="enrichment-panel"
    >
      {notice && (
        <Notice kind="warning" style={{ marginBottom: 8 }}>
          {notice}
        </Notice>
      )}
      {current && (
        <>
          <div className={styles.controls}>
            {lists.length > 1 && (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Gene list</span>
                <select
                  className={styles.select}
                  value={current.id}
                  onChange={(event) => setSelected(event.target.value)}
                  aria-label="Gene list"
                >
                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {libraries.length > 0 && (
              <span className={styles.chips} role="group" aria-label="Libraries">
                {libraries.map(([id, entry]) => {
                  const on = active.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={on ? styles.chipActive : styles.chip}
                      aria-pressed={on}
                      title={`${entry.name}: ${(entry.sets || []).length} sets at q < ${MAX_Q} of ${entry.tested} tested`}
                      onClick={() => toggleLibrary(id)}
                    >
                      {libraryLabel(id, entry.name)} {(entry.sets || []).length}
                    </button>
                  );
                })}
              </span>
            )}
            {hasBackground && (
              <label
                className={styles.check}
                title={
                  `On: sets are tested against the ${backgroundLabel} only, the right comparison for a list taken from them. ` +
                  "Off: against all genes measured in the integrated datasets, which overstates significance for a pre-selected list."
                }
                data-testid="enrichment-background"
              >
                <input type="checkbox" checked={useOwnBackground} onChange={(event) => setUseOwnBackground(event.target.checked)} />
                Background: {backgroundLabel} ({ownBackground.length})
              </label>
            )}
          </div>

          <div className={styles.actions}>
            <SendToMenu genes={current.genes} defaultName={current.id} />
            <TableExportButtons rows={() => exportRows(tableRows)} columns={EXPORT_COLUMNS} filename={filename} />
            <ToolbarButton
              size="sm"
              variant="ghost"
              icon={<FaExternalLinkAlt size={10} aria-hidden="true" />}
              onClick={enrichr}
              disabled={enrichrBusy}
              title="Sends this list to Enrichr (maayanlab.cloud, an external service) and opens its result page with about 200 libraries in a new tab"
            >
              {enrichrBusy ? "Opening Enrichr…" : "Open in Enrichr"}
            </ToolbarButton>
          </div>

          {state.status === "loading" && (
            <div className={styles.muted} role="status">
              Testing the gene sets…
            </div>
          )}
          {state.status === "error" && (
            <Notice kind="danger" style={{ marginBottom: 8 }}>
              {state.error}
            </Notice>
          )}
          {state.status === "done" && result && (
            <>
              <p className={styles.summary}>
                {sameUniverse ? (
                  <>
                    {perLibrary[0].queryGenes} of the {current.genes.length} genes of “{current.id}” are in the background
                    of {perLibrary[0].background.toLocaleString("en-US")} annotated genes ({backgroundText});{" "}
                  </>
                ) : (
                  <>
                    Genes of “{current.id}” ({current.genes.length}) in each library’s background (annotated genes of{" "}
                    {backgroundText}):{" "}
                    {perLibrary
                      .map((e) => `${e.label} ${e.queryGenes} of ${e.background.toLocaleString("en-US")}`)
                      .join(", ")}
                    ;{" "}
                  </>
                )}
                {tested.toLocaleString("en-US")} sets tested, {rows.length} at q &lt; {MAX_Q}. “Open in Enrichr” sends the
                list to maayanlab.cloud.
              </p>
              {rows.length === 0 ? (
                <div className={styles.empty} role="status" data-testid="enrichment-empty">
                  No gene set of {chosen && chosen.length < libraries.length ? "the chosen libraries" : "these libraries"} is
                  over-represented in this list (q &lt; {MAX_Q}).
                </div>
              ) : (
                <>
                  <EnrichmentChart rows={rows.slice(0, CHART_ROWS)} filename={filename} onHover={onTermHover} />
                  <div className={styles.tableHead}>
                    <input
                      type="search"
                      className={styles.filter}
                      placeholder="Filter by set or gene"
                      aria-label="Filter the enriched sets"
                      value={filter}
                      onChange={(event) => setFilter(event.target.value)}
                    />
                    <span className={styles.muted}>
                      {tableRows.length === rows.length ? `${rows.length} sets` : `${tableRows.length} of ${rows.length} sets`}
                    </span>
                  </div>
                  <div className={`${uiStyles.tableScroll} ${styles.scroll}`}>
                    <table className={`${uiStyles.table} ${styles.table}`} data-testid="enrichment-table">
                      <thead>
                        <tr>
                          {SORTABLE.map((column) => (
                            <th
                              key={column.id}
                              className={column.num ? uiStyles.num : undefined}
                              title={column.title}
                              aria-sort={sort === column.id ? (column.desc ? "descending" : "ascending") : undefined}
                            >
                              <button type="button" className={styles.sort} onClick={() => setSort(column.id)}>
                                {column.label}
                                {sort === column.id ? (column.desc ? " ↓" : " ↑") : ""}
                              </button>
                            </th>
                          ))}
                          <th>Genes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableRows.map((row) => (
                          <tr
                            key={row.key}
                            onMouseEnter={onTermHover ? () => onTermHover(row.genes) : undefined}
                            onMouseLeave={onTermHover ? () => onTermHover(null) : undefined}
                          >
                            <td title={row.set}>{row.name}</td>
                            <td className={styles.library} title={row.libraryName}>
                              {row.library}
                            </td>
                            <td className={uiStyles.num}>
                              {row.overlap} / {row.setSize}
                            </td>
                            <td className={uiStyles.num}>{typeof row.fold === "number" ? row.fold.toFixed(1) : "–"}</td>
                            <td className={uiStyles.num}>{formatQ(row.q)}</td>
                            <td className={styles.genes} title={row.genes.join(", ")}>
                              {row.genes.join(", ")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </Panel>
  );
};

const SafeEnrichmentPanel = withErrorBoundary(EnrichmentPanelBody, { label: "Enrichment" });

/**
 * Gene-set enrichment needs genes. Lists of perturbations of a drug dataset
 * hold drugs: for those the block is replaced by a short note, and drug labels
 * in a mixed list are left out (they must never reach Enrichr or the gene
 * page). Lists of measured genes of a drug dataset are genes and are enriched
 * as usual.
 *
 *   dataset   optional: the dataset the lists come from (its registry kind
 *             decides, without waiting for the label tables)
 *   listKind  optional: "genes" (measured genes) or "perturbations"
 */
const EnrichmentPanel = ({ dataset = null, listKind, ...props }) => {
  useDrugLabelsVersion();
  const datasetIsDrug = isDrugDataset(dataset);
  const labelsId = datasetIsDrug ? drugLabelsIdOf(dataset) : undefined;
  // a known genetic dataset is not affected by drug datasets in use elsewhere
  const drugContext = datasetIsDrug || (!dataset && hasActiveDrugDatasets());
  const needsTables = drugContext && listKind !== "genes" && !(datasetIsDrug && listKind === "perturbations");
  const readiness = needsTables ? drugLabelsReadiness(labelsId) : "ready";
  const guard = drugGuard(props.genesets, {
    listKind,
    datasetIsDrug,
    drugContext,
    readiness,
    isDrug: (label) => isDrugLabel(label, labelsId),
  });
  const removed = guard.removed;
  const guardedKey = JSON.stringify(guard.genesets);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const genesets = useMemo(() => guard.genesets, [guardedKey]);

  if (guard.mode === "drugs") {
    return (
      <div role="note" data-testid="enrichment-not-for-drugs" className={styles.muted} style={{ padding: "10px 12px" }}>
        Gene-set enrichment is not offered for lists of drugs. Open a drug on its drug page to see its annotated targets and
        the genes it changes.
      </div>
    );
  }
  if (guard.mode === "loading") {
    return (
      <div role="status" data-testid="enrichment-drug-check" className={styles.muted} style={{ padding: "10px 12px" }}>
        Checking which entries are drugs…
      </div>
    );
  }
  if (guard.mode === "failed") {
    return (
      <div role="note" data-testid="enrichment-drug-check-failed" className={styles.muted} style={{ padding: "10px 12px" }}>
        The drug names could not be loaded, so GeneSetR cannot tell drugs from genes in this list and does not enrich it.{" "}
        <ToolbarButton size="sm" variant="ghost" onClick={() => retryDrugLabels(labelsId)}>
          Try again
        </ToolbarButton>
      </div>
    );
  }
  return (
    <>
      {removed > 0 && (
        <Notice kind="info" style={{ marginBottom: 8 }}>
          {removed} drug {removed === 1 ? "entry was" : "entries were"} left out: enrichment uses the genes of the list only.
        </Notice>
      )}
      <SafeEnrichmentPanel {...props} genesets={genesets} />
    </>
  );
};

export default EnrichmentPanel;
