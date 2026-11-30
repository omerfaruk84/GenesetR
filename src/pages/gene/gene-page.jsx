import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaExternalLinkAlt } from "react-icons/fa";
import { GeneSearch } from "../../components/gene-search";
import { fetchGeneInfo, fetchGeneSummary, resolveGeneAlias } from "../../store/api/genes";
import { baseSymbol, geneLinks, genePagePath } from "../../utils/geneLinks";
import { sendGenesTo } from "../../utils/sendTo";
import { SendToMenu } from "../../components/send-to";
import { effectNoun, isGainDataset } from "../../utils/perturbationKind";
import { GeneAtlas } from "./gene-atlas";
import { GeneConsensus } from "./gene-consensus";
import { GeneDrugs } from "./gene-drugs";
import { GeneInteractions } from "./gene-interactions";
import { GeneRegulators } from "./gene-regulators";
import styles from "./gene-page.module.scss";
import { DivergingValue, SectionNav } from "../../components/ui";
import { GeneOverview } from "./gene-overview";
import { TitleRow, TourLink } from "../../components/ui";

const EXAMPLES = ["ATF4", "MED12", "HSPA5", "TP53", "MYC", "EIF2AK4"];

const fmt = (value, digits = 2) =>
  value === null || value === undefined || Number.isNaN(value) ? "–" : Number(value).toFixed(digits);


const GeneLink = ({ label }) => (
  <Link className={styles.geneLink} to={genePagePath(label)} title={`Open the gene page of ${baseSymbol(label)}`}>
    {label}
  </Link>
);

/** Ranked list of { [labelKey], [valueKey] } rows with a small value bar. */
const RankedList = ({ title, rows, labelKey, valueKey, limit, empty = "None" }) => (
  <div className={styles.ranked}>
    <div className={styles.rankedTitle}>{title}</div>
    {!rows || rows.length === 0 ? (
      <div className={styles.muted}>{empty}</div>
    ) : (
      <ol className={styles.rankedList}>
        {rows.map((row) => (
          <li key={row[labelKey]} className={styles.rankedRow}>
            <GeneLink label={row[labelKey]} />
            <DivergingValue className={styles.value} value={row[valueKey]} limit={limit}>
              {fmt(row[valueKey])}
            </DivergingValue>
          </li>
        ))}
      </ol>
    )}
  </div>
);

const Conservation = ({ conservation, names, gainIds = [] }) => {
  if (!conservation) return null;
  const { datasets, pearson, shared_genes: shared } = conservation;
  const gain = datasets.filter((id) => gainIds.includes(id));
  return (
    <section className={styles.section}>
      <h2>Is the knock-down effect conserved between datasets?</h2>
      <p className={styles.help}>
        Pearson correlation between the knock-down profiles of this gene in each pair of datasets, over the genes
        both measure (z-scores clipped at ±{conservation.z_clip}). Empty cells share fewer than{" "}
        {conservation.min_shared_genes} genes. Values near 1 mean the same genes respond in both contexts.
        {gain.length > 0 &&
          ` In ${gain.map((id) => names[id] || id).join(" and ")} the gene is overexpressed, not knocked down: there a negative correlation with a knock-down dataset is the expected agreement.`}
      </p>
      <div className={styles.tableScroll}>
        <table className={styles.matrix}>
          <thead>
            <tr>
              <th />
              {datasets.map((id) => (
                <th key={id} title={names[id] || id}>
                  <span>{names[id] || id}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {datasets.map((rowId, i) => (
              <tr key={rowId}>
                <th scope="row">{names[rowId] || rowId}</th>
                {datasets.map((colId, j) => (
                  <DivergingValue
                    as="td"
                    key={colId}
                    value={i === j ? null : pearson[i][j]}
                    limit={1}
                    title={`${names[rowId] || rowId} vs ${names[colId] || colId}: r = ${fmt(pearson[i][j])} (${shared[i][j]} shared genes)`}
                  >
                    {i === j ? "" : fmt(pearson[i][j])}
                  </DivergingValue>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const GenePage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const datasetList = useSelector((state) => state.settings?.core?.datasetList);
  const symbol = (params.get("symbol") || "").trim().toUpperCase();

  const [summary, setSummary] = useState(null);
  const [info, setInfo] = useState(null);
  const [state, setState] = useState("idle"); // idle | loading | ready | notFound | error
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [showFullText, setShowFullText] = useState(false);
  const [aliases, setAliases] = useState([]); // official symbols when `symbol` is an alias

  useEffect(() => {
    setSummary(null);
    setInfo(null);
    setSelected(null);
    setShowFullText(false);
    setAliases([]);
    if (!symbol) {
      setState("idle");
      return undefined;
    }
    document.title = `${symbol} – GeneSetR`;
    const controller = new AbortController();
    setState("loading");
    fetchGeneSummary(symbol, { signal: controller.signal })
      .then((data) => {
        setSummary(data);
        setSelected(data.datasets[0]?.dataset || null);
        setState("ready");
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err.message);
        setState(err.notFound ? "notFound" : "error");
        if (err.notFound) {
          resolveGeneAlias(symbol, { signal: controller.signal }).then((hits) => {
            if (!controller.signal.aborted) setAliases(hits);
          });
        }
      });
    fetchGeneInfo(symbol, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setInfo(data);
    });
    return () => {
      controller.abort();
      document.title = "GeneSetR";
    };
  }, [symbol]);

  // Display names: the registry's, then the summary's (for datasets the
  // registry list of this browser does not have yet)
  const names = useMemo(() => {
    const map = {};
    (datasetList || []).forEach((d) => {
      if (d?.id && d.name) map[d.id] = d.name;
    });
    (summary?.datasets || []).forEach((d) => {
      map[d.dataset] = map[d.dataset] || d.name || d.dataset;
    });
    return map;
  }, [summary, datasetList]);

  const current = summary?.datasets.find((d) => d.dataset === selected) || null;
  const open = (target, genes, datasetId) => {
    const path = dispatch(sendGenesTo(target, genes, { datasetId }));
    if (path) navigate(path);
  };

  // Gene plus its closest perturbations in the selected dataset, for "Open in"
  const neighbourhood = useMemo(() => {
    if (!current?.neighbours) return [];
    return [symbol, ...current.neighbours.most_similar.map((row) => row.perturbation)];
  }, [current, symbol]);

  const summaryText = info?.summary || "";
  const longText = summaryText.length > 420;

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.searchRow} data-tour="search">
          <GeneSearch size="lg" autoFocus={!symbol} initialValue={symbol} />
        </div>

        {state === "idle" && (
          <div className={styles.intro}>
            <TitleRow>
          <h1>Explore a gene</h1>
        </TitleRow>
            <p>
              Everything the Perturb-seq datasets in GeneSetR say about one gene: what happens when it is knocked down,
              which perturbations change its expression, which perturbations look most like it, and whether its effect
              is conserved between cell types.
            </p>
            <div className={styles.examples}>
              Try:
              {EXAMPLES.map((example) => (
                <Link key={example} className={styles.chip} to={genePagePath(example)}>
                  {example}
                </Link>
              ))}
            </div>
          </div>
        )}

        {state === "loading" && (
          <div className={styles.status} role="status">
            Reading {symbol} from all datasets…
          </div>
        )}

        {state === "notFound" && (
          <div className={styles.status} role="alert">
            <strong>{symbol}</strong> is neither a perturbation nor a measured gene in any dataset. Check the spelling
            or use the official HGNC symbol.
            {aliases.length > 0 && (
              <div className={styles.examples}>
                Did you mean:
                {aliases.map((hit) => (
                  <Link key={hit.symbol} className={styles.chip} to={genePagePath(hit.symbol)} title={hit.name}>
                    {hit.symbol}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {state === "error" && (
          <div className={styles.status} role="alert">
            Could not load {symbol}: {error}
          </div>
        )}

        {state === "ready" && summary && (
          <>
            <header className={styles.header} data-tour="summary">
              <div className={styles.titleRow}>
                <h1>{summary.symbol}</h1>
                <TourLink />
                {info?.name && <span className={styles.geneName}>{info.name}</span>}
              </div>
              {summaryText && (
                <p className={styles.description}>
                  {showFullText || !longText ? summaryText : `${summaryText.slice(0, 420)}… `}
                  {longText && (
                    <button type="button" className={styles.textButton} onClick={() => setShowFullText((v) => !v)}>
                      {showFullText ? " Show less" : "Show more"}
                    </button>
                  )}
                </p>
              )}
              {(info?.aliases?.length > 0 || summaryText) && (
                <p className={styles.muted}>
                  {info?.aliases?.length > 0 && <>Also known as: {info.aliases.slice(0, 10).join(", ")}. </>}
                  {summaryText && <span className={styles.source}>Description: NCBI RefSeq, through mygene.info.</span>}
                </p>
              )}
              <div className={styles.links}>
                {geneLinks(summary.symbol, info).map((link) => (
                  <a key={link.label} className={styles.chip} href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label} <FaExternalLinkAlt size={10} aria-hidden="true" />
                  </a>
                ))}
              </div>
              <p className={styles.muted}>
                Perturbed in {summary.perturbed_in.length} and measured in {summary.measured_in.length} of{" "}
                {summary.datasets_searched} datasets.
                {summary.perturbed_in.length > 0 && (
                  <>
                    {" "}
                    <Link to={`/cell-cycle?view=gene&gene=${encodeURIComponent(summary.symbol)}`} data-testid="gene-cell-cycle-link">
                      Cell-cycle effect of perturbing {summary.symbol}
                    </Link>
                  </>
                )}
              </p>
            </header>

            <SectionNav
              sections={[
                { id: "gene-overview", label: "At a glance" },
                { id: "gene-consensus", label: "All datasets combined" },
                { id: "gene-atlas", label: "Function atlas" },
                { id: "gene-interactions", label: "Genetic interactions" },
                { id: "gene-datasets", label: "Per dataset" },
                { id: "gene-conservation", label: "Conservation" },
                { id: "gene-drugs", label: "Drugs" },
                { id: "gene-regulators", label: "Transcription factors" },
                current && { id: "gene-details", label: "Details in one dataset" },
              ]}
            />

            <div id="gene-overview" className={styles.anchor}>
              <GeneOverview
                summary={summary}
                selected={selected}
                onSelect={(id) => {
                  setSelected(id);
                  window.setTimeout(() => document.getElementById("gene-details")?.scrollIntoView({ behavior: "smooth" }), 50);
                }}
              />
            </div>

            <div id="gene-consensus" className={styles.anchor}>
              <GeneConsensus symbol={summary.symbol} datasetNames={names} />
            </div>

            <div id="gene-atlas" className={styles.anchor}>
              <GeneAtlas symbol={summary.symbol} />
            </div>

            <div id="gene-interactions" className={styles.anchor}>
              <GeneInteractions symbol={summary.symbol} />
            </div>

            <section className={`${styles.section} ${styles.anchor}`} id="gene-datasets">
              <h2>Per dataset</h2>
              <p className={styles.help}>
                “Own expression” is the z-score of {summary.symbol} itself when it is perturbed (strongly negative
                means an efficient knock-down
                {summary.datasets.some(isGainDataset) ? "; in an overexpression or CRISPRa dataset it should be positive" : ""}
                ). “Genes changed” counts measured genes with |z| ≥{" "}
                {summary.strong_effect_z} under the perturbation; “regulators” counts perturbations that move{" "}
                {summary.symbol} by the same amount. Click a row for the details below.
              </p>
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Dataset</th>
                      <th>Cell line</th>
                      <th>Type</th>
                      <th className={styles.num}>Own expression (z)</th>
                      <th className={styles.num}>Genes changed ↑ / ↓</th>
                      <th className={styles.num}>Regulators ↑ / ↓</th>
                      <th>Most similar perturbations</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.datasets.map((d) => (
                      <tr
                        key={d.dataset}
                        className={d.dataset === selected ? styles.rowSelected : undefined}
                        onClick={() => setSelected(d.dataset)}
                      >
                        <td>
                          <button type="button" className={styles.rowButton} onClick={() => setSelected(d.dataset)}>
                            {d.name || d.dataset}
                          </button>
                        </td>
                        <td>{d.cell_line || "–"}</td>
                        <td>{d.perturbation_type || "–"}</td>
                        <td className={styles.num}>
                          {d.as_perturbation ? (
                            <DivergingValue
                              className={styles.value}
                              value={d.as_perturbation.self_z} limit={5}
                              title={`z-score of ${summary.symbol} under its own ${effectNoun(d)}`}
                            >
                              {fmt(d.as_perturbation.self_z)}
                            </DivergingValue>
                          ) : (
                            <span className={styles.muted}>not perturbed</span>
                          )}
                        </td>
                        <td className={styles.num}>
                          {d.as_perturbation
                            ? `${d.as_perturbation.strong_up} / ${d.as_perturbation.strong_down}`
                            : "–"}
                        </td>
                        <td className={styles.num}>
                          {d.as_target ? `${d.as_target.strong_up} / ${d.as_target.strong_down}` : (
                            <span className={styles.muted}>not measured</span>
                          )}
                        </td>
                        <td>
                          {d.neighbours
                            ? d.neighbours.most_similar.slice(0, 4).map((row, index) => (
                                <React.Fragment key={row.perturbation}>
                                  {index > 0 && ", "}
                                  <GeneLink label={row.perturbation} />
                                </React.Fragment>
                              ))
                            : "–"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div id="gene-conservation" className={styles.anchor}>
              <Conservation
                conservation={summary.conservation}
                names={names}
                gainIds={summary.datasets.filter(isGainDataset).map((d) => d.dataset)}
              />
            </div>

            <div id="gene-drugs" className={styles.anchor}>
              <GeneDrugs symbol={summary.symbol} datasetNames={names} />
            </div>

            <div id="gene-regulators" className={styles.anchor}>
              <GeneRegulators symbol={summary.symbol} datasetNames={names} />
            </div>

            {current && (
              <section className={`${styles.section} ${styles.anchor}`} id="gene-details">
                <h2>Details in {current.name || current.dataset}</h2>
                <div className={styles.datasetChips} role="tablist" aria-label="Dataset">
                  {summary.datasets.map((d) => (
                    <button
                      key={d.dataset}
                      type="button"
                      role="tab"
                      aria-selected={d.dataset === selected}
                      className={`${styles.chip} ${d.dataset === selected ? styles.chipActive : ""}`}
                      onClick={() => setSelected(d.dataset)}
                    >
                      {d.name || d.dataset}
                    </button>
                  ))}
                </div>

                <div className={styles.openIn}>
                  <span className={styles.muted}>Open in:</span>
                  <button type="button" className={styles.action} onClick={() => open("geneRegulation", [symbol], current.dataset)}>
                    Gene regulation
                  </button>
                  <button type="button" className={styles.action} onClick={() => open("expressionAnalyzer", [symbol], current.dataset)}>
                    Expression analyzer
                  </button>
                  <button type="button" className={styles.action} onClick={() => open("multidataset", [symbol])}>
                    Multi-dataset comparison
                  </button>
                  {current.perturbed && (
                    <button type="button" className={styles.action} onClick={() => open("deregulated", [symbol], current.dataset)}>
                      Deregulated genes
                    </button>
                  )}
                  {neighbourhood.length > 2 && (
                    <>
                      <button
                        type="button"
                        className={styles.action}
                        title="The gene and its most similar perturbations"
                        onClick={() => open("correlation", neighbourhood, current.dataset)}
                      >
                        Correlation (with neighbours)
                      </button>
                      <button
                        type="button"
                        className={styles.action}
                        title="The gene and its most similar perturbations"
                        onClick={() => open("pathfinder", neighbourhood, current.dataset)}
                      >
                        Path Explorer (with neighbours)
                      </button>
                    </>
                  )}
                </div>

                <div className={styles.columns}>
                  <div className={styles.card}>
                    <h3>When {symbol} is {isGainDataset(current) ? "overexpressed" : "perturbed"}</h3>
                    {current.as_perturbation ? (
                      <>
                        <p className={styles.help}>Genes whose expression changes most (z-score).</p>
                        <div className={styles.cardActions}>
                          <SendToMenu
                            label="Send these genes to…"
                            datasetId={current.dataset}
                            defaultName={`${symbol} targets (${current.dataset})`}
                            genes={[...current.as_perturbation.top_up, ...current.as_perturbation.top_down].map((row) => row.gene)}
                          />
                        </div>
                        <div className={styles.pair}>
                          <RankedList title="Up-regulated" rows={current.as_perturbation.top_up} labelKey="gene" valueKey="z" limit={5} />
                          <RankedList title="Down-regulated" rows={current.as_perturbation.top_down} labelKey="gene" valueKey="z" limit={5} />
                        </div>
                      </>
                    ) : (
                      <p className={styles.muted}>
                        {symbol} is not {isGainDataset(current) ? "overexpressed" : "perturbed"} in this dataset.
                      </p>
                    )}
                  </div>

                  <div className={styles.card}>
                    <h3>What changes {symbol}</h3>
                    {current.as_target ? (
                      <>
                        <p className={styles.help}>Perturbations that change its expression most (z-score).</p>
                        <div className={styles.cardActions}>
                          <SendToMenu
                            label="Send these perturbations to…"
                            datasetId={current.dataset}
                            defaultName={`${symbol} regulators (${current.dataset})`}
                            genes={[...current.as_target.top_increase, ...current.as_target.top_decrease].map((row) => baseSymbol(row.perturbation))}
                          />
                        </div>
                        <div className={styles.pair}>
                          <RankedList title="Increase it" rows={current.as_target.top_increase} labelKey="perturbation" valueKey="z" limit={5} />
                          <RankedList title="Decrease it" rows={current.as_target.top_decrease} labelKey="perturbation" valueKey="z" limit={5} />
                        </div>
                      </>
                    ) : (
                      <p className={styles.muted}>{symbol} is not among the measured genes of this dataset.</p>
                    )}
                  </div>

                  <div className={styles.card}>
                    <h3>Perturbations that look like {symbol}</h3>
                    {current.neighbours ? (
                      <>
                        <p className={styles.help}>
                          Correlation of {effectNoun(current)} profiles ({current.neighbours.method}). Similar profiles suggest a
                          shared complex or pathway.
                        </p>
                        <div className={styles.cardActions}>
                          <SendToMenu
                            label="Send the similar ones to…"
                            datasetId={current.dataset}
                            defaultName={`${symbol} neighbours (${current.dataset})`}
                            genes={[symbol, ...current.neighbours.most_similar.map((row) => baseSymbol(row.perturbation))]}
                          />
                        </div>
                        <div className={styles.pair}>
                          <RankedList title="Most similar" rows={current.neighbours.most_similar} labelKey="perturbation" valueKey="r" limit={1} />
                          <RankedList title="Most opposite" rows={current.neighbours.most_opposite} labelKey="perturbation" valueKey="r" limit={1} />
                        </div>
                      </>
                    ) : (
                      <p className={styles.muted}>No perturbation correlations for {symbol} in this dataset.</p>
                    )}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export { GenePage };
