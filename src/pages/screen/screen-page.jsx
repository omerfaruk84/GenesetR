import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "../../common/routes";
import { coreSettingsChanged } from "../../store/settings/core-settings";
import { fetchAtlasPathway, fetchAtlasSummary, searchAtlasPathways } from "../../store/api/atlas";
import { fetchIntegratedSummary } from "../../store/api/integrated";
import { PATHWAY_CONTEXT_CHOICES, PATHWAY_ROW_CHOICES, atlasPath, libraryName, setKey } from "../../utils/atlas";
import { datasetContexts, shortSetName } from "../../utils/integrated";
import { MAX_GENES_IN_ADDRESS, parseSymbols, splitSavedList } from "../../utils/regulators";
import { readScreenQuery, screenPath, signatureFormula } from "../../utils/screen";
import { sendGenesTo } from "../../utils/sendTo";
import { Choice, Typeahead, plural, useDebounced } from "../atlas/parts";
import { EXAMPLE_SETS, LibrarySelect, SetView } from "../atlas/pathways-tab";
import { ListBox, useSavedLists } from "../integrated/parts";
import { SignatureMode } from "../integrated/signature-mode";
import atlasStyles from "../atlas/atlas-page.module.scss";
import pageStyles from "../integrated/integrated-page.module.scss";
import styles from "./screen-page.module.scss";
import { TitleRow } from "../../components/ui";

const INPUTS = [
  { id: "pathway", label: "A pathway", about: "A gene set from Hallmark, Reactome, GO, CORUM or GeneSetR's own modules" },
  { id: "list", label: "My gene list", about: "Genes that go up and, optionally, genes that go down" },
  { id: "de", label: "My differential-expression result", about: "A table of genes with fold changes or statistics" },
];

const SCOPES = [
  { id: "all", label: "All knock-down datasets combined", about: "Consensus over every loss-of-function dataset, with the number of cell contexts that agree" },
  { id: "one", label: "One dataset at a time", about: "Gene signature module: scores in a dataset you choose, including activation and drug screens" },
];

/** Load up / down genes into the Gene signature module and open it. */
const useOpenGeneSignature = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  return (up, down = []) => {
    const path = dispatch(sendGenesTo("genesignature", [...up, ...down]));
    if (!path) return;
    dispatch(coreSettingsChanged({ settingName: "signatureFormula", newValue: signatureFormula(up, down) }));
    navigate(path);
  };
};

/** What the Gene signature module does, for the "one dataset" cards. */
const OneDatasetText = () => (
  <p>
    The Gene signature module scores every perturbation of the dataset you choose by how much it moves the signature
    (up genes up, down genes down). It also works for activation and drug screens, which the combined view leaves out,
    and can tick several datasets to compare them side by side.
  </p>
);

/** Pathway as input: search a gene set, then its knock-downs (combined) or hand it to Gene signature. */
const PathwayInput = ({ query, scope }) => {
  const navigate = useNavigate();
  const openGeneSignature = useOpenGeneSignature();
  const { setLibrary, set, library, contexts, rows } = query;
  const [typed, setTyped] = useState("");
  const [options, setOptions] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [genes, setGenes] = useState(null); // genes of the set, for "one dataset"
  const settled = useDebounced(typed.trim(), 200);
  const chosen = !!(setLibrary && set);

  const here = (changes) => screenPath({ input: "pathway", scope, setLibrary, set, library, contexts, rows, ...changes });
  // Links of the tables lead to the atlas: the gene sets that one knock-down moves
  const atlasTo = (changes) => atlasPath({ tab: "pathways", library, contexts, rows, ...changes });

  useEffect(() => {
    let current = true;
    fetchAtlasSummary()
      .then((summary) => {
        if (current) setLibraries(summary?.pathways?.libraries || []);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    searchAtlasPathways(settled, { library, limit: 30, signal: controller.signal })
      .then((sets) => {
        if (!controller.signal.aborted) {
          setOptions(sets.map((entry) => ({ key: setKey(entry), label: entry.name, hint: `${libraryName(entry.library)} · ${entry.size} genes`, entry })));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [settled, library]);

  // "One dataset": only the genes of the set are needed
  useEffect(() => {
    setGenes(null);
    if (scope !== "one" || !chosen) return undefined;
    const controller = new AbortController();
    fetchAtlasPathway({ library: setLibrary, name: set, topN: 1, signal: controller.signal })
      .then((answer) => {
        if (!controller.signal.aborted) setGenes(answer.status === "found" ? answer.data.genes || [] : []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [scope, chosen, setLibrary, set]);

  const asList = (data) => screenPath({ input: "list", up: (data.genes || []).slice(0, MAX_GENES_IN_ADDRESS) });

  return (
    <>
      <div className={atlasStyles.toolbar}>
        <Typeahead
          wide
          label="Search a gene set"
          placeholder="Search a pathway or gene set, e.g. cholesterol"
          initialValue={set}
          options={options}
          onText={setTyped}
          onChoose={(option) => navigate(here({ setLibrary: option.entry.library, set: option.entry.name }))}
        />
        <LibrarySelect libraries={libraries} value={library} onChange={(value) => navigate(here({ library: value }), { replace: true })} />
      </div>
      {scope === "all" && (
        <div className={atlasStyles.controls}>
          <Choice
            label="Minimum contexts"
            title="A knock-down is listed only when at least this many cell types show the effect on their own"
            choices={PATHWAY_CONTEXT_CHOICES}
            value={contexts}
            onChange={(value) => navigate(here({ contexts: value }), { replace: true })}
          />
          <Choice
            label="Rows per page"
            title="Rows shown per page of each table; the page buttons under a table show the rest"
            choices={PATHWAY_ROW_CHOICES}
            value={rows}
            onChange={(value) => navigate(here({ rows: value }), { replace: true })}
          />
        </div>
      )}

      {!chosen && (
        <div className={atlasStyles.row}>
          <span className={atlasStyles.muted}>Try:</span>
          {EXAMPLE_SETS.map((entry) => (
            <Link key={setKey(entry)} className={styles.chip} to={here({ setLibrary: entry.library, set: entry.name })}>
              {entry.name}
            </Link>
          ))}
        </div>
      )}

      {chosen && scope === "all" && (
        <SetView
          query={{ setLibrary, set, contexts, rows }}
          to={atlasTo}
          actions={(data) => (
            <>
              <Link className={styles.action} to={asList(data)} title="Copy the genes of the set into your own list, to edit them or add genes that go down">
                Edit as my gene list
              </Link>
              <Link className={styles.action} to={here({ scope: "one" })} title="Score the set in one dataset with the Gene signature module">
                Score in one dataset
              </Link>
            </>
          )}
        />
      )}

      {chosen && scope === "one" && (
        <section className={styles.handoff} data-testid="screen-pathway-one">
          <h2>{shortSetName(set)} in one dataset</h2>
          <OneDatasetText />
          {genes === null ? (
            <div className={atlasStyles.muted} role="status">
              Reading the genes of the set…
            </div>
          ) : genes.length === 0 ? (
            <div className={atlasStyles.muted} role="alert">
              The pathway atlas has no gene set “{set}” in {libraryName(setLibrary)}.
            </div>
          ) : (
            <div className={styles.handoffActions}>
              <button type="button" className={styles.primary} onClick={() => openGeneSignature(genes)}>
                Open {plural(genes.length, "gene")} in Gene signature
              </button>
              <Link className={styles.action} to={here({ scope: "all" })}>
                Back to all datasets combined
              </Link>
            </div>
          )}
        </section>
      )}
    </>
  );
};

/** Gene list as input, one dataset at a time: the lists go to the Gene signature module. */
const ListOneDataset = ({ query }) => {
  const openGeneSignature = useOpenGeneSignature();
  const savedLists = useSavedLists();
  const upKey = query.up.join("\n");
  const downKey = query.down.join("\n");
  const [upText, setUpText] = useState(upKey);
  const [downText, setDownText] = useState(downKey);
  useEffect(() => setUpText(upKey), [upKey]);
  useEffect(() => setDownText(downKey), [downKey]);
  const up = useMemo(() => parseSymbols(upText), [upText]);
  const down = useMemo(() => parseSymbols(downText), [downText]);

  const loadSaved = (box) => (list) => {
    if (!list) return;
    const split = splitSavedList(list.genes);
    if (split.down.length > 0) {
      setUpText(split.up.join("\n"));
      setDownText(split.down.join("\n"));
    } else if (box === "down") {
      setDownText(split.up.join("\n"));
    } else {
      setUpText(split.up.join("\n"));
    }
  };

  return (
    <section className={styles.handoff} data-testid="screen-list-one">
      <h2>Your signature in one dataset</h2>
      <OneDatasetText />
      <div className={styles.lists}>
        <ListBox
          id="screen-up"
          box="up"
          label="Genes that go up"
          hint={"HMGCS1\nHMGCR\nLDLR"}
          value={upText}
          count={up.length}
          onChange={setUpText}
          savedLists={savedLists}
          onLoad={loadSaved("up")}
        />
        <ListBox
          id="screen-down"
          box="down"
          label="Genes that go down"
          hint="Optional"
          value={downText}
          count={down.length}
          onChange={setDownText}
          savedLists={savedLists}
          onLoad={loadSaved("down")}
        />
      </div>
      <div className={styles.handoffActions}>
        <button type="button" className={styles.primary} disabled={up.length + down.length === 0} onClick={() => openGeneSignature(up, down)}>
          Open in Gene signature
        </button>
      </div>
    </section>
  );
};

/** Differential-expression result as input: Project my signature does it. */
const DeInput = () => (
  <section className={styles.handoff} data-testid="screen-de">
    <h2>Screen with a differential-expression result</h2>
    <p>
      Paste or upload a table of genes with log fold changes or statistics (DESeq2, edgeR, limma, Seurat). Project my
      signature compares your whole profile with every perturbation, using the size of each change rather than only the
      gene names, and lists the perturbations that mimic it and those that reverse it.
    </p>
    <p>
      Only gene names, without values? Use <Link to={screenPath({ input: "list" })}>My gene list</Link> instead.
    </p>
    <div className={styles.handoffActions}>
      <Link className={styles.primary} to={ROUTES.PROJECT_SIGNATURE}>
        Open Project my signature
      </Link>
    </div>
  </section>
);

/**
 * In silico screen: which knock-downs switch a gene programme on or off. The
 * input (pathway, gene list, differential-expression result), the scope and
 * the inputs themselves are in the address.
 */
const ScreenPage = () => {
  const location = useLocation();
  const datasetList = useSelector((state) => state.settings?.core?.datasetList);
  const query = useMemo(() => readScreenQuery(location.search), [location.search]);
  const [summary, setSummary] = useState(null);
  // The last address of each input, so that switching back returns to its result
  const lastAddress = useRef({});
  lastAddress.current[query.input] = `${location.pathname}${location.search}`;

  useEffect(() => {
    document.title = "In silico screen – GeneSetR";
    let current = true;
    fetchIntegratedSummary()
      .then((data) => {
        if (current) setSummary(data);
      })
      .catch(() => {});
    return () => {
      current = false;
      document.title = "GeneSetR";
    };
  }, []);

  const names = useMemo(() => {
    const map = {};
    (datasetList || []).forEach((dataset) => {
      map[dataset.id] = dataset.name || dataset.id;
    });
    return map;
  }, [datasetList]);
  const contextOf = useMemo(() => datasetContexts(summary), [summary]);
  const datasets = summary?.datasets?.length;
  const contexts = summary ? Object.keys(summary.contexts || {}).length : 0;

  const scopeLink = (scope) => {
    if (query.input === "pathway") return screenPath({ input: "pathway", scope, ...query.pathway });
    return screenPath({ input: "list", scope, ...query.list });
  };

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.inner}>
        <TitleRow>
          <h1>In silico screen</h1>
        </TitleRow>
        <p className={pageStyles.lead}>
          Which genes, when knocked down, switch a gene programme on or off? Pick a pathway, paste your own gene list
          or bring a differential-expression result: GeneSetR ranks every perturbed gene by how far it moves the
          programme
          {datasets ? `, in ${datasets} knock-down datasets from ${contexts} cell contexts` : ""}, and says how many
          cell contexts agree.
        </p>
        <p className={styles.note} data-testid="screen-note">
          The readout is the mRNA of the programme&rsquo;s genes, not a cell phenotype. Most screens are CRISPRi
          knock-downs: a gene whose knock-down <em>lowers</em> the programme is needed for it, and one whose knock-down{" "}
          <em>raises</em> it normally holds it down. For the effect of switching genes on, see{" "}
          <Link to={ROUTES.TF_REGULATORS}>TF regulators</Link> (overexpression).
        </p>

        <div className={styles.switches}>
          <div className={styles.switch} role="tablist" aria-label="Input">
            <span className={styles.switchLabel}>Start from</span>
            {INPUTS.map((input) => (
              <Link
                key={input.id}
                role="tab"
                aria-selected={query.input === input.id}
                className={query.input === input.id ? styles.chipActive : styles.chip}
                title={input.about}
                to={lastAddress.current[input.id] || screenPath({ input: input.id })}
              >
                {input.label}
              </Link>
            ))}
          </div>
          {query.input !== "de" && (
            <div className={styles.switch} role="tablist" aria-label="Scope">
              <span className={styles.switchLabel}>Score in</span>
              {SCOPES.map((scope) => (
                <Link
                  key={scope.id}
                  role="tab"
                  aria-selected={query.scope === scope.id}
                  className={query.scope === scope.id ? styles.chipActive : styles.chip}
                  title={scope.about}
                  to={scopeLink(scope.id)}
                >
                  {scope.label}
                </Link>
              ))}
            </div>
          )}
        </div>

        {query.input === "pathway" && <PathwayInput query={query.pathway} scope={query.scope} />}
        {query.input === "list" && query.scope === "all" && (
          <SignatureMode
            query={query.list}
            summary={summary}
            names={names}
            contextOf={contextOf}
            pathOf={(params) => screenPath({ input: "list", ...params })}
          />
        )}
        {query.input === "list" && query.scope === "one" && <ListOneDataset query={query.list} />}
        {query.input === "de" && <DeInput />}
      </div>
    </div>
  );
};

export { ScreenPage };
