import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import styles from "./mainpage.module.scss";
import { GeneSearch } from "../../components/gene-search";
import { SiteFooter } from "../../components/site-footer";
import { NAV_GROUPS } from "../../components/top-bar/navigation";
import { startTour } from "../../components/tour";
import { ROUTES } from "../../common/routes";
import { EXAMPLE_INTEGRATED_SIGNATURES } from "../../utils/examples";
import { screenPath } from "../../utils/screen";
import { isDrugDataset } from "../../utils/perturbationKind";
import { useTheme } from "../../utils/theme";
import { fetchIntegratedSummary } from "../../store/api/integrated";
import { fetchDrugCollection } from "../../store/api/drugs";
import { CASE_STUDIES } from "../../utils/caseStudies";
import { GITHUB_URL } from "../../utils/appInfo";

// Examples of the In silico screen card: two pathways and one gene list
const SCREEN_EXAMPLES = [
  { label: "Cholesterol homeostasis", to: screenPath({ setLibrary: "hallmark", set: "Cholesterol Homeostasis" }) },
  { label: "Interferon alpha response", to: screenPath({ setLibrary: "hallmark", set: "Interferon Alpha Response" }) },
  ...EXAMPLE_INTEGRATED_SIGNATURES.filter((example) => example.id === "isr").map((example) => ({
    label: `${example.name} (a gene list)`,
    to: screenPath({ input: "list", up: example.up, down: example.down, run: true }),
  })),
];

// Finished results a visitor can open with one click. The pictures are
// screenshots of these very pages (public/images/home, one per theme).
const SHOWCASE = [
  {
    id: "gene",
    title: "Everything about one gene",
    text: "What ATF4 controls and what controls it, in every dataset and combined.",
    to: `${ROUTES.GENE}?symbol=ATF4`,
  },
  {
    id: "atlas",
    title: "A map of gene function",
    text: "Genes whose knock-downs have the same consequences sit together: complexes and pathways.",
    to: `${ROUTES.ATLAS}?tab=map`,
  },
  {
    id: "screen",
    title: "An in silico screen",
    text: "The knock-downs that switch cholesterol synthesis on or off, with the cell types that agree.",
    to: screenPath({ setLibrary: "hallmark", set: "Cholesterol Homeostasis" }),
  },
  {
    id: "drug",
    title: "A drug across cancer cell lines",
    text: "Trametinib: response by dose, the genes it changes and the knock-downs that mimic it.",
    to: `${ROUTES.DRUG}?id=TRAMETINIB`,
  },
  {
    id: "interactions",
    title: "Genetic interactions",
    text: "What two genes do together beyond the sum of each alone, for every gene pair of a combinatorial screen.",
    to: `${ROUTES.INTERACTIONS}?dataset=NormanK562a`,
  },
  {
    id: "cellcycle",
    title: "Cell-cycle effects",
    text: "Which perturbations push cells into G1, S or G2/M, from the single cells of each screen.",
    to: ROUTES.CELL_CYCLE,
  },
];

const formatCount = (value) => (Number.isFinite(value) ? value.toLocaleString("en-US") : null);

/** Numbers of the collection, read from the API so they never go stale. */
const useCollectionStats = () => {
  const datasetList = useSelector((state) => state.settings?.core?.datasetList) || [];
  const [summary, setSummary] = useState(null);
  const [drugs, setDrugs] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => fetchIntegratedSummary())
      .then((data) => alive && setSummary(data))
      .catch(() => {});
    Promise.resolve()
      .then(() => fetchDrugCollection())
      .then((data) => alive && setDrugs(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const screens = datasetList.filter((d) => d && !d.derived && !d.isUserDataset && !isDrugDataset(d)).length;
  const drugTable = (drugs?.tables || []).find((table) => table.table === "drug");
  const drugLines = (drugs?.tables || []).filter((table) => table.table !== "drug" && table.table !== "dose").length;
  return [
    { value: screens || null, label: "Perturb-seq screens", to: ROUTES.DATASETS },
    {
      value: summary?.contexts ? Object.keys(summary.contexts).length : null,
      label: "cell contexts combined",
      to: ROUTES.INTEGRATED,
    },
    { value: summary?.perturbations ?? null, label: "genes perturbed", to: ROUTES.GENE },
    { value: summary?.genes ?? null, label: "genes measured", to: ROUTES.GENE },
    {
      value: drugTable?.treatments ?? null,
      label: drugLines ? `drugs in ${drugLines} cell lines` : "drugs",
      to: ROUTES.DRUG,
    },
  ];
};

const ShowcaseCard = ({ item, theme }) => {
  const [broken, setBroken] = useState(false);
  return (
    <Link className={styles.showCard} to={item.to} data-testid={`showcase-${item.id}`}>
      <div className={styles.showImage}>
        {!broken && (
          <img
            key={theme}
            src={`${process.env.PUBLIC_URL}/images/home/${item.id}-${theme}.jpg`}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
          />
        )}
      </div>
      <div className={styles.showText}>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </div>
    </Link>
  );
};

const MainPage = () => {
  const stats = useCollectionStats();
  const theme = useTheme() === "dark" ? "dark" : "light";
  const shown = stats.filter((stat) => stat.value);

  useEffect(() => {
    document.title = "GeneSetR: Perturb-seq screens in one place";
  }, []);

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <h1>What does a gene do, and what controls it?</h1>
        <p className={styles.lead}>
          GeneSetR puts published Perturb-seq screens in one place: the change in expression of every measured gene
          after the knock-down, knock-out or activation of every perturbed gene, in many cell types, and after
          treatment with hundreds of drugs. Look up a gene, bring a gene list, or ask which knock-downs move a pathway.
        </p>

        <div className={styles.search} data-tour="home-search">
          <GeneSearch size="lg" placeholder="Explore a gene across all datasets, e.g. ATF4" />
        </div>
        <button type="button" className={styles.tourButton} onClick={startTour}>
          New here? Take the 1-minute tour
        </button>

        {shown.length > 0 && (
          <dl className={styles.stats} data-testid="home-stats">
            {shown.map((stat) => (
              <Link key={stat.label} to={stat.to} className={styles.stat}>
                <dt>{formatCount(stat.value)}</dt>
                <dd>{stat.label}</dd>
              </Link>
            ))}
          </dl>
        )}
      </header>

      <section className={styles.feature} data-testid="home-screen">
        <div className={styles.featureText}>
          <div className={styles.featureKicker}>In silico screen</div>
          <h2>Which knock-downs switch a pathway on or off?</h2>
          <p>
            Pick a pathway or paste your own gene list. GeneSetR ranks every perturbed gene of all knock-down screens
            by how far it lowers or raises the programme, and says in how many cell contexts the effect is seen.
          </p>
          <div className={styles.featureExamples}>
            <span>Try:</span>
            {SCREEN_EXAMPLES.map((example) => (
              <Link key={example.label} to={example.to}>
                {example.label}
              </Link>
            ))}
          </div>
        </div>
        <Link className={styles.featureButton} to={ROUTES.SCREEN}>
          Start a screen
        </Link>
      </section>

      <section aria-labelledby="home-showcase">
        <h2 id="home-showcase" className={styles.sectionTitle}>
          See a finished result
        </h2>
        <div className={styles.showGrid}>
          {SHOWCASE.map((item) => (
            <ShowcaseCard key={item.id} item={item} theme={theme} />
          ))}
        </div>
      </section>

      <section aria-labelledby="home-questions">
        <h2 id="home-questions" className={styles.sectionTitle}>
          Start from your question
        </h2>
        <div className={styles.entryGrid}>
          {NAV_GROUPS.map((group) => (
            <section key={group.id} className={styles.entryCard}>
              <h3>{group.title}</h3>
              <p>{group.question}</p>
              <ul>
                {group.items
                  .filter((item) => !item.advanced)
                  .map((item) => (
                    <li key={item.name}>
                      <Link to={item.to} title={item.about}>
                        {item.name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="home-cases">
        <h2 id="home-cases" className={styles.sectionTitle}>
          Worked examples
        </h2>
        <div className={styles.caseGrid}>
          {CASE_STUDIES.map((study) => (
            <Link key={study.id} className={styles.caseCard} to={`${ROUTES.ABOUTUS}?section=examples#case-${study.id}`}>
              <div className={styles.caseKicker}>{study.kicker}</div>
              <h3>{study.title}</h3>
              <p>{study.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      <p className={styles.terms}>
        Free to use for everyone, academic or commercial, with no registration. The software is open source under
        the{" "}
        <a href={`${GITHUB_URL}/blob/HEAD/LICENSE`} target="_blank" rel="noopener noreferrer">
          MIT licence
        </a>
        . Each dataset keeps the licence of its source: most allow any use, two are for non-commercial use only (see{" "}
        <Link to={ROUTES.DATASETS}>Datasets</Link>). How the values are calculated is on the{" "}
        <Link to={ROUTES.METHODS}>Methods</Link> page.
      </p>

      <SiteFooter />
    </div>
  );
};

export { MainPage };
