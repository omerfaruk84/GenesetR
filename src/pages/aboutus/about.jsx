import React, { useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../common/routes";
import styles from "./about.module.scss";
import { SERVER_ADDRESS } from "../../store/api/config";
import VideoHelpPage from "../../components/video-help";
import { SiteFooter } from "../../components/site-footer";
import { NAV_GROUPS } from "../../components/top-bar/navigation";
import { startTour } from "../../components/tour";
import { CASE_STUDIES } from "../../utils/caseStudies";
import { CONTACT_EMAIL, GITHUB_ISSUES_URL } from "../../utils/appInfo";
import { FAQ, MODULE_GUIDE } from "../../utils/moduleGuide";
import { UPDATES, formatUpdateDate } from "./updates";
import helpVideo0 from "../../common/videos/1.webm";
import helpVideo1 from "../../common/videos/2.webm";
import helpVideo2 from "../../common/videos/3.webm";
import helpVideo3 from "../../common/videos/4.webm";
import helpVideo4 from "../../common/videos/5.webm";
import helpVideo5 from "../../common/videos/6.webm";

// `label` is also the value of ?demo= (the "Watch a demo" links of the pages)
const VIDEOS = [
  { label: "Correlation", video: helpVideo0 },
  { label: "Dimensionality reduction", video: helpVideo1 },
  { label: "Gene regulation", video: helpVideo2 },
  { label: "Heatmap", video: helpVideo3 },
  { label: "Path Explorer", video: helpVideo4 },
  { label: "Gene signature", video: helpVideo5 },
];

// Sections of the page; the open one is in the address (?section=)
const SECTIONS = [
  { id: "guide", label: "Guide to the pages" },
  { id: "examples", label: "Worked examples" },
  { id: "questions", label: "Questions and answers" },
  { id: "videos", label: "Demo videos" },
  { id: "api", label: "API" },
  { id: "updates", label: "What is new" },
  { id: "contact", label: "Contact" },
];

const Guide = () => (
  <>
    <div className={styles.start}>
      <div>
        <h2>Three ways to start</h2>
        <ol>
          <li>
            <strong>A gene.</strong> Type it in the search box of the <Link to={ROUTES.HOME}>start page</Link>: the{" "}
            <Link to={ROUTES.GENE}>gene page</Link> shows what its perturbation changes and what changes it, in every
            dataset and combined.
          </li>
          <li>
            <strong>A pathway or a gene list.</strong> The <Link to={ROUTES.SCREEN}>In silico screen</Link> ranks the
            knock-downs that switch it on or off.
          </li>
          <li>
            <strong>Your own result.</strong> <Link to={ROUTES.PROJECT_SIGNATURE}>Project my signature</Link> finds
            the perturbations that mimic or reverse a differential-expression table.
          </li>
        </ol>
      </div>
      <div className={styles.startActions}>
        <button type="button" className={styles.primaryButton} onClick={startTour}>
          Take the 1-minute tour
        </button>
        <Link to={ROUTES.METHODS}>How the values are calculated</Link>
      </div>
    </div>

    <p className={styles.lead}>
      On the analysis pages the settings are in the sidebar on the left: choose the dataset, enter genes (the
      “Example” button loads a set that gives a clear result) and press the button at the top. “Send to…” moves any
      gene list to another page, and “Share / reproduce” gives a link, the request as code and a methods text.
    </p>

    {NAV_GROUPS.map((group) => (
      <section key={group.id} className={styles.guideGroup}>
        <h2>{group.title}</h2>
        <p className={styles.guideQuestion}>{group.question}</p>
        <div className={styles.guideGrid}>
          {group.items
            .filter((item) => !item.secondary && !item.advanced)
            .map((item) => {
              const guide = MODULE_GUIDE[item.to] || {};
              return (
                <article key={item.name} className={styles.guideCard} id={`guide-${item.to.slice(1)}`}>
                  <h3>
                    <Link to={item.to}>{item.name}</Link>
                  </h3>
                  <p className={styles.guideAbout}>{item.about}</p>
                  <dl>
                    {guide.give && (
                      <>
                        <dt>You give</dt>
                        <dd>{guide.give}</dd>
                      </>
                    )}
                    {guide.get && (
                      <>
                        <dt>You get</dt>
                        <dd>{guide.get}</dd>
                      </>
                    )}
                    {guide.tip && (
                      <>
                        <dt>Tip</dt>
                        <dd>{guide.tip}</dd>
                      </>
                    )}
                  </dl>
                  {guide.demo && (
                    <Link className={styles.guideDemo} to={`${ROUTES.ABOUTUS}?demo=${encodeURIComponent(guide.demo)}`}>
                      Watch the demo video
                    </Link>
                  )}
                </article>
              );
            })}
        </div>
      </section>
    ))}
  </>
);

const Examples = () => (
  <>
    <p className={styles.lead}>
      Four questions answered step by step. Every step links to the page with the example loaded, so you can follow
      it and then replace the example with your own gene, pathway or result.
    </p>
    {CASE_STUDIES.map((study) => (
      <article key={study.id} className={styles.card} id={`case-${study.id}`}>
        <div className={styles.kicker}>{study.kicker}</div>
        <h2>{study.title}</h2>
        <ol className={styles.steps}>
          {study.steps.map((step) => (
            <li key={step.text}>
              {step.text}
              {step.link && (
                <>
                  {" "}
                  <Link to={step.link.to}>{step.link.label} →</Link>
                </>
              )}
            </li>
          ))}
        </ol>
        <p className={styles.outcome}>
          <strong>What you have at the end.</strong> {study.outcome}
        </p>
      </article>
    ))}
  </>
);

const Questions = () => (
  <div className={styles.faq}>
    {FAQ.map((item) => (
      <details key={item.q} className={styles.faqItem}>
        <summary>{item.q}</summary>
        <p>{item.a}</p>
      </details>
    ))}
    <p className={styles.lead}>
      The terms used on the pages are explained in the <Link to={`${ROUTES.METHODS}#glossary`}>glossary</Link>.
    </p>
  </div>
);

const Videos = ({ selected, onSelect }) => {
  const tab = VIDEOS[selected];
  return (
    <>
      <p className={styles.lead}>
        Short silent demonstrations of six of the analysis pages, recorded with the 2023 interface: the buttons look
        different now, the steps are the same.
      </p>
      <div className={styles.tabs} role="tablist" aria-label="Demo videos">
        {VIDEOS.map((item, index) => (
          <button
            key={item.label}
            type="button"
            role="tab"
            aria-selected={index === selected}
            className={`${styles.tab} ${index === selected ? styles.tabActive : ""}`}
            onClick={() => onSelect(index)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <VideoHelpPage key={tab.label} videoFile={tab.video} />
    </>
  );
};

const Api = () => {
  const base = SERVER_ADDRESS;
  return (
    <div className={styles.card}>
      <h2>Use GeneSetR from a script</h2>
      <p>
        Every value on the site is available through a REST API. No key and no registration are needed: without a key
        a client may send 100 requests per minute.
      </p>
      <ul>
        <li>
          <a href={`${base}/docs`} target="_blank" rel="noreferrer">
            Interactive documentation (Swagger UI)
          </a>{" "}
          ·{" "}
          <a href={`${base}/redoc`} target="_blank" rel="noreferrer">
            ReDoc
          </a>{" "}
          ·{" "}
          <a href={`${base}/openapi.json`} target="_blank" rel="noreferrer">
            OpenAPI description
          </a>
        </li>
        <li>
          On every analysis page, “Share / reproduce” writes the request of the result on screen as Python or curl.
        </li>
      </ul>
      <pre className={styles.codeBlock}>{`curl "${base}/api/v1/datasets"\ncurl "${base}/api/v1/genes/ATF4"`}</pre>
      <h2>Higher limits</h2>
      <p>
        For a pipeline that needs more, ask for an API key at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}
        with a line about what you plan to do. Send the key in the <code>X-API-Key</code> header; it raises the limit
        tenfold.
      </p>
      <h2>For AI assistants</h2>
      <p>
        GeneSetR also offers a Model Context Protocol (MCP) endpoint at <code>{`${base}/mcp`}</code> with read-only
        tools for the same data, so that an assistant such as Claude can look values up while it answers.
      </p>
    </div>
  );
};

const Updates = () => (
  <ol className={styles.timeline}>
    {UPDATES.map((update) => (
      <li key={update.date} className={styles.update}>
        <div className={styles.updateDate}>{formatUpdateDate(update.date)}</div>
        <div className={styles.updateBody}>
          {update.title && <h3>{update.title}</h3>}
          {update.body && <p>{update.body}</p>}
          {update.items && (
            <ul>
              {update.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {update.content}
        </div>
      </li>
    ))}
  </ol>
);

const Contact = () => (
  <div className={`${styles.card} ${styles.contact}`}>
    <div>
      <p>
        Found a problem, miss a dataset or have an idea? Write to{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or{" "}
        <a href={GITHUB_ISSUES_URL} target="_blank" rel="noopener noreferrer">
          open an issue on GitHub
        </a>
        . For a problem with a result, the link from “Share / reproduce” lets us see exactly what you saw.
      </p>
      <p>GeneSetR is developed in the Saatcioglu laboratory, Department of Biosciences, University of Oslo.</p>
    </div>
    <div className={styles.names}>
      Dr. Omer Kuzu
      <span>&amp;</span>
      Prof. Fahri Saatcioglu
    </div>
  </div>
);

const AboutPage = () => {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();

  // ?demo=Heatmap (the "Watch a demo" links) opens the videos at that one
  const demo = String(params.get("demo") || "").toLowerCase();
  const found = VIDEOS.findIndex((item) => item.label.toLowerCase() === demo);
  const asked = params.get("section") || (demo === "api" ? "api" : demo ? "videos" : "guide");
  const section = SECTIONS.some((item) => item.id === asked) ? asked : "guide";

  const open = (id) => {
    const next = new URLSearchParams();
    if (id !== "guide") next.set("section", id);
    setParams(next, { replace: true });
  };
  const selectVideo = (index) => {
    const next = new URLSearchParams();
    next.set("demo", VIDEOS[index].label);
    setParams(next, { replace: true });
  };

  // A link to one entry (#case-..., #guide-...) opens at that entry
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({ block: "start" });
  }, [hash, section]);

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1>Help</h1>
        <nav className={styles.tabs} aria-label="Help sections">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={item.id === section ? "page" : undefined}
              className={`${styles.tab} ${item.id === section ? styles.tabActive : ""}`}
              onClick={() => open(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <section className={styles.section} data-testid={`help-${section}`}>
          {section === "guide" && <Guide />}
          {section === "examples" && <Examples />}
          {section === "questions" && <Questions />}
          {section === "videos" && <Videos selected={found >= 0 ? found : 0} onSelect={selectVideo} />}
          {section === "api" && <Api />}
          {section === "updates" && <Updates />}
          {section === "contact" && <Contact />}
        </section>

        <SiteFooter />
      </div>
    </div>
  );
};

export default AboutPage;
