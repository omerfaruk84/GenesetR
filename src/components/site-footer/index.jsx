import React from "react";
import { Link } from "react-router-dom";
import { FaGithub } from "react-icons/fa";
import { ROUTES } from "../../common/routes";
import { APP_VERSION, CITATION, CONTACT_EMAIL, GITHUB_ISSUES_URL, GITHUB_URL, SITE_URL } from "../../utils/appInfo";
import styles from "./site-footer.module.scss";

/**
 * Footer of the pages without the sidebar: how to cite, who runs the site,
 * and the links a visitor looks for at the bottom of a page (methods, data
 * licences, privacy, contact, source code).
 */
const SiteFooter = () => (
  <footer className={styles.footer} data-testid="site-footer">
    <div className={styles.cite} id="refer">
      <div className={styles.title}>{CITATION ? "To acknowledge GeneSetR, please cite" : "If you use GeneSetR"}</div>
      {CITATION ? (
        <a href={CITATION.url} id="citation-link" target="_blank" rel="noreferrer">
          {CITATION.authors} <i>{CITATION.title}</i>. {CITATION.journal}, doi:{CITATION.doi}
        </a>
      ) : (
        <span>
          Name GeneSetR v{APP_VERSION} with its address, {SITE_URL.replace("https://", "")}. A paper on this version
          is in preparation.
        </span>
      )}
      <div className={styles.note}>
        {CITATION ? "and the papers" : "Please also cite the papers"} of the datasets you used; each is listed with its
        licence on the <Link to={ROUTES.DATASETS}>Datasets</Link> page.
      </div>
    </div>

    <div className={styles.logos}>
      <a target="_blank" rel="noopener noreferrer" href="https://www.uio.no/" className={styles.logo}>
        <img alt="University of Oslo" src={`${process.env.PUBLIC_URL}/images/uio-logo.png`} width="121" height="38" />
      </a>
      <a target="_blank" rel="noopener noreferrer" href="https://saatcioglulab.org/" className={styles.logo}>
        <img alt="Saatcioglu Lab" src={`${process.env.PUBLIC_URL}/images/fslab2.png`} />
      </a>
    </div>

    <nav className={styles.links} aria-label="About this site">
      <Link to={ROUTES.METHODS}>Methods and glossary</Link>
      <Link to={ROUTES.ABOUTUS}>Help</Link>
      <Link to={`${ROUTES.ABOUTUS}?section=updates`}>What is new</Link>
      <Link to={`${ROUTES.ABOUTUS}?section=api`}>API</Link>
      <Link to={`${ROUTES.METHODS}#privacy`}>Privacy</Link>
      <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
      <a target="_blank" rel="noopener noreferrer" href={GITHUB_ISSUES_URL}>
        <FaGithub aria-hidden="true" /> Report a problem
      </a>
      <a target="_blank" rel="noopener noreferrer" href={GITHUB_URL}>
        Source code
      </a>
      <span className={styles.version}>GeneSetR v{APP_VERSION}</span>
    </nav>
  </footer>
);

export { SiteFooter };
