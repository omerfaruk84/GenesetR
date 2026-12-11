import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TableExportButtons } from "../../components/export-buttons";
import { LocalEnrichment } from "../../components/local-enrichment";
import { ConsensusTable } from "../../components/regulator-table/consensus-table";
import { SendToMenu } from "../../components/send-to";
import { genePagePath } from "../../utils/geneLinks";
import {
  CONSENSUS_EXPORT_COLUMNS,
  MIN_CONTEXT_CHOICES,
  ROW_CHOICES,
  SET_EXPORT_COLUMNS,
  consensusExportRows,
  correctedCount,
  formatQ,
  integratedPath,
  rowName,
  shortSetName,
} from "../../utils/integrated";
import { DivergingValue, Explainer, Pager, TableSearch, matchesSearch, usePaged } from "../../components/ui";
import { listGeneLists, useWorkspaceVersion } from "../../utils/workspace";
import styles from "./integrated-page.module.scss";

export const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const fmt = (value, digits = 2) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "–";

const slug = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const Score = ({ value, limit = 6, digits = 2 }) => (
  <DivergingValue className={styles.value} value={value} limit={limit}>
    {fmt(value, digits)}
  </DivergingValue>
);

/** Address of the gene mode for a name, as a perturbation or as a measured gene. */
export const geneModeLink = (view, controls) => (name) => integratedPath({ mode: "gene", symbol: name, view, ...controls });

/** The gene lists saved in the workspace, kept up to date. */
export const useSavedLists = () => {
  const [savedLists, setSavedLists] = useState([]);
  const workspaceVersion = useWorkspaceVersion();
  useEffect(() => {
    let current = true;
    listGeneLists()
      .then((lists) => {
        if (current) setSavedLists(lists);
      })
      .catch(() => {
        if (current) setSavedLists([]);
      });
    return () => {
      current = false;
    };
  }, [workspaceVersion]);
  return savedLists;
};

/** One list box with the menu of saved lists. */
export const ListBox = ({ id, label, box, hint, value, count, onChange, savedLists, onLoad }) => (
  <div className={styles.listBox}>
    <div className={styles.listHead}>
      <label htmlFor={id}>{label}</label>
      <span className={styles.muted}>{plural(count, "gene")}</span>
    </div>
    <textarea
      id={id}
      className={styles.textarea}
      value={value}
      spellCheck={false}
      placeholder={hint}
      onChange={(event) => onChange(event.target.value)}
    />
    <select
      className={styles.select}
      value=""
      aria-label={`Load a saved gene list (${box} list)`}
      disabled={savedLists.length === 0}
      onChange={(event) => onLoad(savedLists.find((list) => list.id === event.target.value))}
    >
      <option value="">{savedLists.length === 0 ? "No saved gene lists yet" : "Load a saved gene list…"}</option>
      {savedLists.map((list) => (
        <option key={list.id} value={list.id}>
          {list.name} ({list.count})
        </option>
      ))}
    </select>
  </div>
);

const Choice = ({ label, title, choices, value, onChange }) => (
  <span className={styles.control} title={title}>
    {label}
    {choices.map((choice) => (
      <button
        key={choice}
        type="button"
        className={choice === value ? styles.chipActive : styles.chip}
        aria-pressed={choice === value}
        aria-label={`${label} ${choice}`}
        onClick={() => onChange(choice)}
      >
        {choice}
      </button>
    ))}
  </span>
);

/** Minimum number of contexts and rows per page; `onChange({ minContexts, rows })`. */
export const Controls = ({ minContexts, rows, onChange, withContexts = true }) => (
  <div className={styles.controls}>
    {withContexts && (
      <Choice
        label="Minimum contexts"
        title="A row is listed only when at least this many distinct cell contexts show the effect on their own"
        choices={MIN_CONTEXT_CHOICES}
        value={minContexts}
        onChange={(value) => onChange({ minContexts: value, rows })}
      />
    )}
    <Choice
      label="Rows per page"
      title="Rows shown per page of each table; the page buttons under a table show the rest"
      choices={ROW_CHOICES}
      value={rows}
      onChange={(value) => onChange({ minContexts, rows: value })}
    />
  </div>
);

/** What the columns mean and what they cannot show; `children` is the sentence specific to a mode. */
export const Explain = ({ summary, children }) => {
  const datasets = summary?.datasets?.length;
  const contexts = summary ? Object.keys(summary.contexts || {}).length : 0;
  const corrected = correctedCount(summary);
  return (
    <div data-testid="integrated-explain">
      <p className={styles.explain}>{children} Open a row for the value in each dataset.</p>
      <Explainer summary="How the columns are calculated">
      <p>
      <strong>Meta z</strong> combines the z-scores of the loss-of-function datasets (CRISPRi and knock-out
      {datasets ? `; ${datasets} datasets in ${contexts} cell contexts` : ""}) that have the pair: their sum divided by
      the square root of their number. <strong>Datasets</strong> is how many have the pair, <strong>Supporting</strong>{" "}
      how many of them show the effect on their own (|z| ≥ {summary?.supportZ ?? 2}, same sign), and{" "}
      <strong>Contexts</strong> in how many distinct cell types the supporting datasets are, out of the cell types that
      have the pair. Several datasets share a cell type, so the number of contexts is the honest count of
      reproductions. An effect that is missing in a small screen is not evidence of absence: small screens perturb and
      measure fewer genes.
      </p>
      <p>
      The values here are corrected for technical
      variation{corrected ? ` (${corrected.corrected} of the ${corrected.total} datasets have enough knock-downs of unexpressed genes to estimate it)` : ""} and rescaled per
      dataset, so they can differ slightly from the per-dataset pages. <strong>q</strong> is the false discovery rate
      of a meta z. More on the <Link to="/methods#integrated">Methods</Link> page.
      </p>
      </Explainer>
    </div>
  );
};

/**
 * A result table with its heading, "Send to" and export buttons.
 *   rows       consensus rows or rows of the perturbation-set answer
 *   sendLabel  text of the "Send to" button
 */
export const ResultCard = ({
  testId,
  title,
  hint,
  rows,
  nameHeader,
  linkTo,
  linkTitle,
  names,
  contextOf,
  empty,
  sendLabel = "Send the genes to…",
  exclude = [],
  limit,
  detailLimit,
  pageSize,
  noun = "genes",
}) => {
  const list = rows || [];
  const isSet = list.length > 0 && list[0].byPerturbation !== undefined;
  return (
    <div className={styles.tableCard} data-testid={testId}>
      <div className={styles.tableHead}>
        <div>
          <h3>{title}</h3>
          {hint && <div className={styles.muted}>{hint}</div>}
        </div>
        {list.length > 0 && (
          <div className={styles.headActions}>
            <SendToMenu genes={list.map(rowName)} label={sendLabel} defaultName={`Integrated: ${title}`} exclude={exclude} drugs={false} />
            <TableExportButtons
              rows={() => consensusExportRows(list, title)}
              columns={isSet ? SET_EXPORT_COLUMNS : CONSENSUS_EXPORT_COLUMNS}
              filename={`genesetr-integrated-${slug(title)}`}
            />
          </div>
        )}
      </div>
      <ConsensusTable
        rows={list}
        nameHeader={nameHeader}
        linkTo={linkTo}
        linkTitle={linkTitle}
        names={names}
        contextOf={contextOf}
        empty={empty}
        limit={limit}
        detailLimit={detailLimit}
        pageSize={pageSize}
        noun={noun}
        title={title}
      />
      {list.length > 0 && (
        <div className={styles.below}>
          <LocalEnrichment
            genes={list.map(rowName)}
            label={`Enrichment of these ${list.length} genes`}
            filename={`genesetr-integrated-enrichment-${slug(title)}`}
          />
        </div>
      )}
    </div>
  );
};

/**
 * "Pathways affected": gene sets whose genes go up or down over the whole
 * consensus profile of a perturbation (`libraries` of the pathways answer).
 */
export const PathwaysBlock = ({ symbol, data }) => {
  const libraries = Object.entries(data?.libraries || {});
  const [library, setLibrary] = useState("");
  const [search, setSearch] = useState("");
  if (libraries.length === 0) return null;
  const current = libraries.find(([id]) => id === library) || libraries[0];
  const [, entry] = current;
  const setText = (row) => [row.set, ...(row.genes || [])];
  const allSets = (entry.up || []).length + (entry.down || []).length;
  const matchingSets = ["up", "down"].reduce(
    (sum, key) => sum + (entry[key] || []).filter((row) => matchesSearch(setText(row), search)).length,
    0
  );
  const exportRows = () =>
    libraries.flatMap(([, lib]) =>
      ["up", "down"].flatMap((direction) =>
        (lib[direction] || []).map((row) => ({ ...row, library: lib.name, direction, genes: (row.genes || []).join(";") }))
      )
    );
  return (
    <div className={`${styles.tableCard} ${styles.block}`} data-testid="integrated-pathways">
      <div className={styles.tableHead}>
        <div>
          <h3>Pathways affected</h3>
          <div className={styles.muted}>
            Gene sets whose genes go up or down over the whole consensus profile of the {symbol} knock-down (
            {(data.genes ?? 0).toLocaleString("en-US")} genes). The q-values are optimistic because the genes of a
            pathway are co-regulated; read the tables as a ranking.
          </div>
        </div>
        <div className={styles.headActions}>
          {libraries.map(([id, lib]) => (
            <button
              key={id}
              type="button"
              className={id === current[0] ? styles.chipActive : styles.chip}
              aria-pressed={id === current[0]}
              onClick={() => setLibrary(id)}
            >
              {lib.name}
            </button>
          ))}
          <TableExportButtons
            rows={exportRows}
            columns={[
              { accessorKey: "library", header: "Library" },
              { accessorKey: "direction", header: "Direction" },
              { accessorKey: "set", header: "Gene set" },
              { accessorKey: "setSize", header: "Set size" },
              { accessorKey: "z", header: "z" },
              { accessorKey: "meanZ", header: "Mean meta z of the genes" },
              { accessorKey: "q", header: "q" },
              { accessorKey: "genes", header: "Leading genes" },
            ]}
            filename={`genesetr-integrated-pathways-${symbol}`}
          />
        </div>
      </div>
      <TableSearch
        value={search}
        onChange={setSearch}
        count={matchingSets}
        total={allSets}
        noun="gene sets"
        placeholder="Find a gene set or gene"
        label="Find a gene set, or a gene among the leading genes of the sets"
        testId="integrated-pathways-search"
      />
      <div className={styles.pathwayPair}>
        {[
          { key: "up", title: `Up when ${symbol} is knocked down` },
          { key: "down", title: `Down when ${symbol} is knocked down` },
        ].map((group) => {
          const rows = (entry[group.key] || []).filter((row) => matchesSearch(setText(row), search));
          return (
            <div key={group.key} className={styles.scroll} data-testid={`integrated-pathways-${group.key}`}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{group.title}</th>
                    <th className={styles.num} title="Genes in the set">
                      Size
                    </th>
                    <th className={styles.num} title="Score of the set against the rest of the profile">
                      z
                    </th>
                    <th className={styles.num} title="Optimistic: the genes of a pathway are co-regulated">
                      q
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={4} className={styles.muted}>
                        {search.trim() ? "No match" : `None of ${entry.tested} sets`}
                      </td>
                    </tr>
                  )}
                  {rows.map((row) => (
                    <tr key={row.set} title={`${row.set}. Leading genes: ${(row.genes || []).join(", ")}`}>
                      <td>{shortSetName(row.set)}</td>
                      <td className={styles.num}>{row.setSize}</td>
                      <td className={styles.num}>
                        <Score value={row.z} limit={10} />
                      </td>
                      <td className={styles.num}>{formatQ(row.q)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Effects seen in one cell context and not in the others (`contextSpecific` of the API). */
export const ContextSpecificCard = ({ testId, title, hint, rows, nameHeader, linkTo, pageSize, noun = "genes" }) => {
  const list = rows || [];
  const paging = usePaged(rows, pageSize, (row) => row.label);
  return (
    <div className={styles.tableCard} data-testid={testId}>
      <div className={styles.tableHead}>
        <div>
          <h3>{title}</h3>
          <div className={styles.muted}>{hint}</div>
        </div>
        {list.length > 0 && (
          <TableExportButtons
            rows={list}
            columns={[
              { accessorKey: "label", header: nameHeader },
              { accessorKey: "context", header: "Context" },
              { accessorKey: "z", header: "z in this context" },
              { accessorKey: "restZ", header: "Combined z in the other contexts" },
              { accessorKey: "otherContexts", header: "Other contexts" },
            ]}
            filename={`genesetr-integrated-${slug(title)}`}
          />
        )}
      </div>
      <TableSearch paging={paging} noun={noun} label={`Find a gene in: ${title}`} />
      {list.length === 0 ? (
        <div className={styles.muted}>None</div>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{nameHeader}</th>
                <th>Context</th>
                <th className={styles.num} title="Combined z-score of the datasets of this cell context">
                  z here
                </th>
                <th className={styles.num} title="Combined z-score of the datasets of all other cell contexts">
                  z elsewhere
                </th>
                <th className={styles.num} title="Number of other cell contexts that have this pair">
                  Other contexts
                </th>
              </tr>
            </thead>
            <tbody>
              {paging.rows.map((row) => (
                <tr key={`${row.label}|${row.context}`}>
                  <td>
                    <Link className={styles.geneLink} to={linkTo(row.label)}>
                      {row.label}
                    </Link>
                  </td>
                  <td>
                    <span className={styles.tag}>{row.context}</span>
                  </td>
                  <td className={styles.num}>
                    <Score value={row.z} limit={10} />
                  </td>
                  <td className={styles.num}>
                    <Score value={row.restZ} limit={10} />
                  </td>
                  <td className={styles.num}>{row.otherContexts ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager paging={paging} total={list.length} noun={noun} label={`Pages of ${title.toLowerCase()}`} />
    </div>
  );
};

/**
 * Evidence from the gain-of-function datasets (TF overexpression), shown beside
 * the loss-of-function consensus and never mixed into it.
 *   overexpression  { datasetId: { [key]: [{ perturbation, z }] } }
 *   groups          [{ key, title }] - the two directions
 */
const OverexpressionCard = ({ dataset, group, rows, names, pageSize }) => {
  const paging = usePaged(rows, pageSize, (row) => row.perturbation);
  return (
    <div className={styles.tableCard}>
      <div className={styles.tableHead}>
        <div>
          <h3>{group.title}</h3>
          <div className={styles.muted}>{names[dataset] || dataset}: the TF is overexpressed, not knocked down</div>
        </div>
        {rows.length > 0 && (
          <div className={styles.headActions}>
            <SendToMenu genes={rows.map((row) => row.perturbation)} label="Send the TFs to…" defaultName={`Integrated: ${group.title}`} drugs={false} />
            <TableExportButtons
              rows={rows}
              columns={[
                { accessorKey: "perturbation", header: "Overexpressed TF" },
                { accessorKey: "z", header: "z" },
              ]}
              filename={`genesetr-integrated-${slug(group.title)}`}
            />
          </div>
        )}
      </div>
      <TableSearch paging={paging} noun="TFs" placeholder="Find a TF" label={`Find a TF in: ${group.title} (${names[dataset] || dataset})`} />
      {rows.length === 0 ? (
        <div className={styles.muted}>None</div>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Overexpressed TF</th>
                <th className={styles.num}>z</th>
              </tr>
            </thead>
            <tbody>
              {paging.rows.map((row) => (
                <tr key={row.perturbation}>
                  <td>
                    <Link className={styles.geneLink} to={genePagePath(row.perturbation)} title={`Open the gene page of ${row.perturbation}`}>
                      {row.perturbation}
                    </Link>
                  </td>
                  <td className={styles.num}>
                    <Score value={row.z} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager paging={paging} total={rows.length} noun="TFs" label={`Pages of ${group.title.toLowerCase()}`} />
    </div>
  );
};

export const OverexpressionCards = ({ overexpression, groups, names, subject, pageSize }) => {
  const entries = Object.entries(overexpression || {});
  if (entries.length === 0) {
    return (
      <p className={styles.muted} data-testid="integrated-overexpression-none">
        No overexpression evidence: {subject} not measured in the TF Atlas.
      </p>
    );
  }
  return (
    <div className={styles.pair} data-testid="integrated-overexpression">
      {entries.flatMap(([dataset, lists]) =>
        groups.map((group) => (
          <OverexpressionCard
            key={`${dataset}|${group.key}`}
            dataset={dataset}
            group={group}
            rows={lists?.[group.key] || []}
            names={names}
            pageSize={pageSize}
          />
        ))
      )}
    </div>
  );
};
