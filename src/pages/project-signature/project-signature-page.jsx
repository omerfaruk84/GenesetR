import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { SendToMenu } from "../../components/send-to";
import { DatasetMultiSelect, DatasetSelect } from "../../components/dataset-picker";
import { TableExportButtons } from "../../components/export-buttons";
import { divergingStyle } from "../../utils/palette";
import { usePalette } from "../../utils/theme";
import { runSignatureProjection } from "../../store/api";
import { parseDeText } from "../../utils/deTable";
import { EXAMPLE_SIGNATURES } from "../../utils/examples";
import { baseSymbol, genePagePath } from "../../utils/geneLinks";
import { describe as describeDrug, loadDrugLabels, useDrugLabelsVersion } from "../../utils/drugLabels";
import { drugPagePath, isDrugDataset } from "../../utils/perturbationKind";
import styles from "./project-signature-page.module.scss";
import { TitleRow } from "../../components/ui";

const METHODS = [
  { id: "cosine", label: "Cosine similarity", about: "Default. Uses the size of the changes." },
  { id: "pearson", label: "Pearson correlation", about: "Like cosine, after centring both profiles." },
  { id: "spearman", label: "Spearman correlation", about: "Rank based; robust to a few extreme values." },
];

const MAX_FILE_BYTES = 20 * 1024 * 1024;

const fmt = (value, digits = 3) => (value === null || value === undefined ? "–" : Number(value).toFixed(digits));

// A match from a drug dataset opens the drug page; its name and targets come
// from the label tables once they are loaded (the drug id is shown until then)
const GeneLink = ({ label, isDrug, drug }) =>
  isDrug ? (
    <Link
      className={styles.geneLink}
      to={drugPagePath(label)}
      title={
        drug
          ? [drug.moaFine || drug.moaBroad, drug.targets.length > 0 ? `targets ${drug.targets.join(", ")}` : ""]
              .filter(Boolean)
              .join(" · ") || undefined
          : undefined
      }
    >
      {drug ? drug.display : label}
    </Link>
  ) : (
    <Link className={styles.geneLink} to={genePagePath(label)}>
      {label}
    </Link>
  );

/**
 * Ranked table of perturbations with their score.
 * `isDrugRow(row)` says whether a row comes from a drug dataset (decided by its
 * dataset, never by whether the label tables have loaded); `drugOf(label)`
 * returns the drug's description for display, or null.
 */
const ScoreTable = ({ title, hint, rows, scoreKey, showZ, showDatasets, isDrugRow = () => false, drugOf = () => null, datasetId }) => {
  const palette = usePalette();
  const drugRows = rows.map((row) => isDrugRow(row));
  const drugs = rows.map((row, index) => (drugRows[index] ? drugOf(row.perturbation) : null));
  const allDrugs = rows.length > 0 && drugRows.every(Boolean);
  // Drug ids must never reach modules for genes: a mixed table sends its gene rows only
  const sendList = allDrugs
    ? rows.map((row) => row.perturbation)
    : rows.filter((row, index) => !drugRows[index]).map((row) => baseSymbol(row.perturbation));
  const mixed = !allDrugs && drugRows.some(Boolean);
  return (
  <div className={styles.tableCard}>
    <div className={styles.tableHead}>
      <div>
        <h3>{title}</h3>
        <div className={styles.muted}>{hint}</div>
      </div>
      <SendToMenu
        genes={sendList}
        label={mixed ? "Send genes to…" : "Send to…"}
        defaultName={title}
        drugs={allDrugs}
        datasetId={allDrugs ? datasetId : undefined}
      />
    </div>
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>#</th>
            <th>{allDrugs ? "Drug" : "Perturbation"}</th>
            <th className={styles.num}>Score</th>
            {showZ && <th className={styles.num} title="How unusual the score is among all perturbations of the dataset (robust z)">z</th>}
            {showDatasets && <th className={styles.num}>Datasets</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.perturbation}>
              <td className={styles.rank}>{index + 1}</td>
              <td>
                <GeneLink label={row.perturbation} isDrug={drugRows[index]} drug={drugs[index]} />
              </td>
              <td className={styles.num}>
                <span className={styles.value} style={divergingStyle(row[scoreKey], 1, palette)}>
                  {fmt(row[scoreKey])}
                </span>
              </td>
              {showZ && <td className={styles.num}>{fmt(row.z, 1)}</td>}
              {showDatasets && <td className={styles.num}>{row.datasets}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
  );
};

const ProjectSignaturePage = () => {
  const datasetList = useSelector((state) => state.settings?.core?.datasetList);
  const datasets = useMemo(
    () => (datasetList || []).filter((d) => d.isDrResult !== true && d.isUserUploaded !== true && d.derived !== true),
    [datasetList]
  );

  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [maxPadj, setMaxPadj] = useState("");
  const [selected, setSelected] = useState(null); // dataset ids; null = default not chosen yet
  const [method, setMethod] = useState("cosine");
  const [state, setState] = useState("idle"); // idle | running | done | error
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState("combined");
  // The drug collection has one table per cell line: listed only on request
  const [showLineTables, setShowLineTables] = useState(false);
  const fileInput = useRef(null);

  // Default selection: the genome-wide datasets
  useEffect(() => {
    if (selected === null && datasets.length > 0) {
      const genomeWide = datasets.filter((d) => d.isWholeGenome).map((d) => d.id);
      setSelected(genomeWide.length > 0 ? genomeWide : [datasets[0].id]);
    }
  }, [datasets, selected]);

  // Parse as the user types, so problems show before running
  const parsed = useMemo(() => {
    if (!text.trim()) return { empty: true };
    try {
      const threshold = maxPadj === "" ? null : Number(maxPadj);
      return parseDeText(text, { maxPadj: Number.isFinite(threshold) ? threshold : null });
    } catch (err) {
      return { error: err.message };
    }
  }, [text, maxPadj]);

  // Counted per distinct gene (a table can repeat a gene; the first row counts)
  const uniqueRows = useMemo(() => {
    if (!parsed.signature) return [];
    const seen = new Set();
    return parsed.signature.filter(([gene]) => (seen.has(gene) ? false : (seen.add(gene), true)));
  }, [parsed]);
  const geneCount = uniqueRows.length;
  const up = uniqueRows.filter((row) => row[1] > 0).length;
  const down = geneCount - up;
  const chosen = selected || [];
  const canRun = !!parsed.signature && geneCount >= 10 && chosen.length > 0 && state !== "running";

  const names = useMemo(() => Object.fromEntries(datasets.map((d) => [d.id, d.name || d.id])), [datasets]);

  const isLineTable = (d) => isDrugDataset(d) && d.drugTable === "line";
  const lineTableCount = datasets.filter(isLineTable).length;
  const offeredDatasets = datasets.filter((d) => showLineTables || !isLineTable(d) || chosen.includes(d.id));

  // Matches from drug datasets are drug ids: their names come from the label tables
  const drugDatasetIds = useMemo(() => new Set(datasets.filter(isDrugDataset).map((d) => d.id)), [datasets]);
  const resultDrugIds = useMemo(
    () => (result?.datasets || []).map((d) => d.dataset).filter((id) => drugDatasetIds.has(id)),
    [result, drugDatasetIds]
  );
  useEffect(() => {
    resultDrugIds.forEach((id) => loadDrugLabels(id));
  }, [resultDrugIds]);
  useDrugLabelsVersion();
  const drugIn = (ids) => (label) => {
    for (const id of ids) {
      const drug = describeDrug(label, id);
      if (drug) return drug;
    }
    return null;
  };
  // Combined rows list the datasets they come from in `scores`
  const combinedIsDrug = (row) => Object.keys(row?.scores || {}).some((id) => drugDatasetIds.has(id));

  const loadFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("The file is larger than 20 MB. A differential-expression table should be much smaller.");
      setState("error");
      return;
    }
    setText(await file.text());
    setFileName(file.name);
  };

  const loadExample = (example) => {
    setText(example.formula);
    setFileName("");
    setMaxPadj("");
  };

  const datasetGroup = (d) => (isDrugDataset(d) ? "Drug screen" : d.isWholeGenome ? "Genome-wide screens" : "Focused screens");
  const pickerOptions = offeredDatasets.map((d) => ({
    id: d.id,
    name: d.name || d.id,
    group: datasetGroup(d),
    detail: [d.cellLine, d.perturbationType].filter(Boolean).join(" · "),
    title: d.description || d.name,
  }));

  const run = async () => {
    setState("running");
    setError("");
    setResult(null);
    try {
      const data = await runSignatureProjection({ signature: parsed.signature, datasets: chosen, method, topN: 50 });
      setResult(data);
      const firstOk = data.datasets.find((d) => !d.error);
      setTab(data.combined ? "combined" : firstOk?.dataset);
      setState("done");
    } catch (err) {
      setError(err?.message || "The analysis failed");
      setState("error");
    }
  };

  // One row per match, for the CSV, TSV and Excel exports
  const exportRows = () => {
    const rows = [];
    if (result.combined) {
      ["mimic", "reverse"].forEach((direction) =>
        result.combined[direction].forEach((row, i) =>
          rows.push({ dataset: "combined", direction, rank: i + 1, perturbation: row.perturbation, score: row.mean_score, z: "", datasets: row.datasets })
        )
      );
    }
    result.datasets.filter((d) => !d.error).forEach((d) =>
      ["mimic", "reverse"].forEach((direction) =>
        d[direction].forEach((row, i) =>
          rows.push({ dataset: d.dataset, direction, rank: i + 1, perturbation: row.perturbation, score: row.score, z: row.z, datasets: "" })
        )
      )
    );
    return rows;
  };

  const current = result && tab !== "combined" ? result.datasets.find((d) => d.dataset === tab) : null;
  const currentIsDrug = !!current && drugDatasetIds.has(current.dataset);

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <TitleRow>
          <h1>Project my signature</h1>
        </TitleRow>
        <p className={styles.lead}>
          Bring a differential-expression result from your own experiment and find the perturbations whose effect on
          the transcriptome looks the same (they <em>mimic</em> your condition) or the opposite (they <em>reverse</em>{" "}
          it). A strong mimic suggests that your condition acts through that gene or its pathway.
        </p>

        <div className={styles.layout}>
          <section className={styles.inputCard} data-tour="input">
            <h2>1. Your signature</h2>
            <p className={styles.muted}>
              Paste or upload a DESeq2, edgeR, limma or Seurat table (gene plus log fold change or test statistic), two
              columns “gene value”, or an up/down list such as <code>ATF4+DDIT3-TUBB</code>.
            </p>
            <textarea
              className={styles.textarea}
              value={text}
              spellCheck={false}
              placeholder={"gene\tlog2FoldChange\tpadj\nATF4\t2.31\t1e-12\nDDIT3\t1.87\t3e-9\nTUBB\t-0.92\t0.004"}
              aria-label="Differential-expression table"
              onChange={(event) => {
                setText(event.target.value);
                setFileName("");
              }}
            />
            <div className={styles.row}>
              <button type="button" className={styles.action} onClick={() => fileInput.current?.click()}>
                Choose a file…
              </button>
              <input ref={fileInput} type="file" accept=".csv,.tsv,.txt" hidden onChange={loadFile} />
              {fileName && <span className={styles.muted}>{fileName}</span>}
            </div>
            <div className={styles.row}>
              <span className={styles.muted}>Examples:</span>
              {EXAMPLE_SIGNATURES.map((example) => (
                <button key={example.id} type="button" className={styles.chip} title={example.about} onClick={() => loadExample(example)}>
                  {example.name}
                </button>
              ))}
            </div>

            <div className={styles.parseStatus} role="status">
              {parsed.empty && <span className={styles.muted}>Nothing entered yet.</span>}
              {parsed.error && <span className={styles.errorText}>{parsed.error}</span>}
              {parsed.signature && (
                <>
                  <strong>{geneCount}</strong> genes read ({up} up, {down} down)
                  {parsed.valueColumn && (
                    <>
                      {" "}
                      using column <code>{parsed.valueColumn}</code>
                    </>
                  )}
                  {parsed.skipped > 0 && <>; {parsed.skipped} rows skipped</>}.
                  {geneCount < 10 && <span className={styles.errorText}> At least 10 genes are needed.</span>}
                </>
              )}
            </div>
            {parsed.padjColumn !== undefined && parsed.padjColumn !== null && (
              <label className={styles.inline}>
                Keep only genes with <code>{parsed.padjColumn}</code> ≤
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  placeholder="all"
                  className={styles.small}
                  value={maxPadj}
                  onChange={(event) => setMaxPadj(event.target.value)}
                />
              </label>
            )}

            <h2>2. Datasets to compare with</h2>
            <div className={styles.datasetPicker}>
              {datasets.length === 0 ? (
                <span className={styles.muted}>Loading datasets…</span>
              ) : (
                <DatasetMultiSelect
                  label="Compare with"
                  options={pickerOptions}
                  value={chosen}
                  onChange={setSelected}
                  testId="signature-datasets"
                  footer={
                    lineTableCount > 0 && (
                      <button type="button" className={styles.linkButton} aria-expanded={showLineTables} onClick={() => setShowLineTables((v) => !v)}>
                        {showLineTables ? "Hide" : "Show"} the {lineTableCount} cell-line tables
                      </button>
                    )
                  }
                />
              )}
              {chosen.length > 0 && (
                <div className={styles.chosenNames} title={chosen.map((id) => names[id] || id).join(", ")}>
                  {chosen.map((id) => names[id] || id).join(" · ")}
                </div>
              )}
            </div>

            <h2>3. Similarity measure</h2>
            <div className={styles.methods}>
              {METHODS.map((m) => (
                <label key={m.id} className={styles.method}>
                  <input type="radio" name="method" checked={method === m.id} onChange={() => setMethod(m.id)} />
                  <span>
                    <strong>{m.label}</strong>
                    <span className={styles.muted}> {m.about}</span>
                  </span>
                </label>
              ))}
            </div>

            <button type="button" className={styles.run} data-tour="start" disabled={!canRun} onClick={run}>
              {state === "running" ? "Comparing…" : "Find matching perturbations"}
            </button>
            {!canRun && state !== "running" && (
              <div className={styles.muted}>
                {!parsed.signature ? "Enter a signature first." : chosen.length === 0 ? "Select at least one dataset." : ""}
              </div>
            )}
          </section>

          <section className={styles.results} data-tour="output">
            {state === "idle" && (
              <div className={styles.placeholder}>
                <h2>How it works</h2>
                <ol>
                  <li>Your signature is matched to the genes each dataset measures.</li>
                  <li>
                    Every perturbation gets a score between −1 and 1: the similarity between your signature and the
                    expression changes that perturbation causes.
                  </li>
                  <li>
                    With two or more datasets, a combined ranking averages the score of each gene over the datasets that
                    perturb it; hits that repeat across cell types are the most trustworthy.
                  </li>
                </ol>
                <p className={styles.muted}>
                  Scores describe similarity, not statistical significance. The z column says how far a score lies from
                  the bulk of perturbations in the same dataset.
                </p>
              </div>
            )}
            {state === "running" && <div className={styles.status} role="status">Comparing your signature with every perturbation…</div>}
            {state === "error" && <div className={styles.status} role="alert">{error}</div>}

            {state === "done" && result && (
              <>
                <div className={styles.resultHead}>
                  <div className={styles.muted}>
                    {result.signature_genes} signature genes ({result.signature_up} up, {result.signature_down} down) ·{" "}
                    {METHODS.find((m) => m.id === result.method)?.label} · z-scores clipped at ±{result.z_clip}
                  </div>
                  <TableExportButtons rows={exportRows} filename="genesetr-signature-projection" />
                </div>
                <DatasetSelect
                  label="Show"
                  testId="signature-result-dataset"
                  className={styles.resultPicker}
                  value={tab}
                  onChange={setTab}
                  options={[
                    ...(result.combined ? [{ id: "combined", name: `Combined over ${result.datasets.filter((d) => !d.error).length} datasets` }] : []),
                    ...result.datasets.map((d) => ({
                      id: d.dataset,
                      name: `${names[d.dataset] || d.dataset}${d.error ? " (skipped)" : ""}`,
                      disabled: !!d.error,
                      title: d.error || `${d.genes_used} signature genes used`,
                      group: result.combined ? "One dataset" : "",
                    })),
                  ]}
                />
                {result.datasets.filter((d) => d.error).map((d) => (
                  <div key={d.dataset} className={styles.warning}>
                    {names[d.dataset] || d.dataset}: {d.error}
                  </div>
                ))}

                {tab === "combined" && result.combined && (
                  <div className={styles.pair}>
                    <ScoreTable title="Mimic your signature" hint="Mean score over the datasets that perturb the gene" rows={result.combined.mimic} scoreKey="mean_score" showDatasets isDrugRow={combinedIsDrug} drugOf={drugIn(resultDrugIds)} />
                    <ScoreTable title="Reverse your signature" hint="Mean score over the datasets that perturb the gene" rows={result.combined.reverse} scoreKey="mean_score" showDatasets isDrugRow={combinedIsDrug} drugOf={drugIn(resultDrugIds)} />
                  </div>
                )}
                {current && !current.error && (
                  <>
                    <div className={styles.muted}>
                      {current.genes_used} of your genes are measured here; compared with {current.perturbations}{" "}
                      {drugDatasetIds.has(current.dataset) ? "drug treatments" : "perturbations"}.
                    </div>
                    <div className={styles.pair}>
                      <ScoreTable title="Mimic your signature" hint={names[current.dataset] || current.dataset} rows={current.mimic} scoreKey="score" showZ isDrugRow={() => currentIsDrug} drugOf={drugIn(currentIsDrug ? [current.dataset] : [])} datasetId={current.dataset} />
                      <ScoreTable title="Reverse your signature" hint={names[current.dataset] || current.dataset} rows={current.reverse} scoreKey="score" showZ isDrugRow={() => currentIsDrug} drugOf={drugIn(currentIsDrug ? [current.dataset] : [])} datasetId={current.dataset} />
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export { ProjectSignaturePage };
