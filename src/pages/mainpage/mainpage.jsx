import React from "react";
import { Link } from "react-router-dom";
import { FaGithub } from "react-icons/fa";
import styles from "./mainpage.module.scss";
import { GeneSearch } from "../../components/gene-search";
import { NAV_GROUPS } from "../../components/top-bar/navigation";
import { startTour } from "../../components/tour";
import { ROUTES } from "../../common/routes";
import { EXAMPLE_INTEGRATED_SIGNATURES } from "../../utils/examples";
import { screenPath } from "../../utils/screen";

// Examples of the In silico screen card: two pathways and one gene list
const SCREEN_EXAMPLES = [
  { label: "Cholesterol homeostasis", to: screenPath({ setLibrary: "hallmark", set: "Cholesterol Homeostasis" }) },
  { label: "Interferon alpha response", to: screenPath({ setLibrary: "hallmark", set: "Interferon Alpha Response" }) },
  ...EXAMPLE_INTEGRATED_SIGNATURES.filter((example) => example.id === "isr").map((example) => ({
    label: `${example.name} (a gene list)`,
    to: screenPath({ input: "list", up: example.up, down: example.down, run: true }),
  })),
];

const MainPage = () => {
  return (
    <>
      <div className={styles.page}>
        <header className={styles.hero}>
          <h1>GeneSetR</h1>
          <p className={styles.lead}>
            GeneSetR puts published Perturb-seq screens in one place: genome-wide and focused CRISPR knock-down,
            knock-out and activation screens in many cell types, and the Tahoe-100M drug screen. Look up what a gene
            does and what controls it, cluster and score your own gene lists, combine all screens into one answer,
            find partners and predicted functions in the function atlas, and compare drugs with knock-downs. Free
            for all uses, including commercial ones.
          </p>

          <div className={styles.search} data-tour="home-search">
            <GeneSearch size="lg" placeholder="Explore a gene across all datasets, e.g. ATF4" />
          </div>
          <button type="button" className={styles.tourButton} onClick={startTour}>
            New here? Take the 1-minute tour
          </button>
        </header>

        <section className={styles.feature} data-testid="home-screen">
          <div className={styles.featureText}>
            <div className={styles.featureKicker}>In silico screen</div>
            <h2>Which knock-downs switch a pathway on or off?</h2>
            <p>
              Pick a pathway or paste your own gene list. GeneSetR ranks every perturbed gene of all knock-down
              screens by how far it lowers or raises the programme, and says in how many cell types the effect is
              seen.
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

        <div className={styles.entryGrid}>
          {NAV_GROUPS.map((group) => (
            <section key={group.id} className={styles.entryCard}>
              <h2>{group.title}</h2>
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

        <footer className={styles.footer}>
          <div id="refer" className={styles.cite}>
            <div className={styles.footerTitle}>To acknowledge GeneSetR, please cite</div>
            <a
              href="https://www.biorxiv.org/content/10.1101/2023.09.18.558211v1"
              id="citation-link"
              target="_blank"
              rel="noreferrer"
            >
              Kuzu OF, Saatcioglu F. <i>GeneSetR: A web server for gene set analysis based on genome-wide Perturb-Seq data</i>.
              bioRxiv 2023, doi:10.1101/2023.09.18.558211
            </a>
            <div className={styles.footerNote}>
              and the papers of the datasets you used (listed on the <Link to="/datasets">Datasets</Link> page).
            </div>
          </div>

          <div className={styles.logos}>
            <a target="_blank" rel="noopener noreferrer" href="https://www.uio.no/" className={styles.logo}>
              <img alt="University of Oslo" src={`${process.env.PUBLIC_URL}/images/uio-logo2.png`} />
            </a>
            <a target="_blank" rel="noopener noreferrer" href="https://saatcioglulab.org/" className={styles.logo}>
              <img alt="Saatcioglu Lab" src={`${process.env.PUBLIC_URL}/images/fslab2.png`} />
            </a>
          </div>

          <div className={styles.github}>
            <a target="_blank" rel="noopener noreferrer" href="https://github.com/omerfaruk84/GenesetR/issues">
              <FaGithub size={18} aria-hidden="true" /> Click here to raise an issue on GitHub
            </a>
            <span className={styles.githubNote}>
              Would you like to contribute? Visit our{" "}
              <a target="_blank" rel="noopener noreferrer" href="https://github.com/omerfaruk84/GenesetR">
                GitHub page
              </a>
              .
            </span>
          </div>
        </footer>
      </div>
    </>
  );
};

export { MainPage };
