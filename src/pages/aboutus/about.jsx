import React, { useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../common/routes";
import styles from "./about.module.scss";
import { SERVER_ADDRESS } from "../../store/api/config";
import { SiteFooter } from "../../components/site-footer";
import { NAV_GROUPS, NAV_LINKS } from "../../components/top-bar/navigation";
import { startTour } from "../../components/tour";
import { MODULE_TOURS } from "../../components/tour/tours";
import { CASE_STUDIES } from "../../utils/caseStudies";
import { CONTACT_EMAIL, GITHUB_ISSUES_URL } from "../../utils/appInfo";
import { FAQ, MODULE_GUIDE } from "../../utils/moduleGuide";
import { UPDATES, formatUpdateDate } from "./updates";

// Sections of the page; the open one is in the address (?section=)
const SECTIONS = [
  { id: "guide", label: "Guide to the pages" },
  { id: "examples", label: "Worked examples" },
  { id: "questions", label: "Questions and answers" },
  { id: "tours", label: "Guided tours" },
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
        <button type="button" className={styles.primaryButton} onClick={() => startTour()}>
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
                  {MODULE_TOURS[item.to] && (
                    <button type="button" className={styles.guideTour} onClick={() => startTour(item.to)}>
                      Show me how on the page
                    </button>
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

// Tours that open a page and point at its controls in the order of the work
// in the order of the navigation, each page once
const TOURS = [...new Set([...NAV_GROUPS.flatMap((group) => group.items.map((item) => item.to)), ...NAV_LINKS.map((link) => link.to)])]
  .filter((route) => MODULE_TOURS[route])
  .map((route) => [route, MODULE_TOURS[route]]);

const Tours = () => (
  <>
    <p className={styles.lead}>
      A guided tour opens the page and points at its controls one after the other: what to choose, what to enter, what
      the button does and how to read the result. A tour runs no analysis; on a page that is still empty it opens an example, so there is a result to point at. Leave a tour at any step with Esc. The same
      tour starts from “Show me how” next to the title of each of these pages.
    </p>
    <ul className={styles.tourList}>
      <li>
        <div>
          <strong>The site in one minute</strong>
          <span>The menu, the gene search, and the steps every analysis page shares.</span>
        </div>
        <button type="button" className={styles.primaryButton} onClick={() => startTour()}>
          Start
        </button>
      </li>
      {TOURS.map(([route, tour]) => (
        <li key={route} data-testid={`tour-${route.replace("/", "")}`}>
          <div>
            <strong>{tour.title}</strong>
            <span>{tour.about || tour.steps[0].text}</span>
          </div>
          <button type="button" className={styles.secondaryButton} onClick={() => startTour(route)}>
            Start
          </button>
        </li>
      ))}
    </ul>
  </>
);

/** The template script of the API section (run against the live API before it is changed). */
export const pythonTemplate = (base) => `import json
import time
import requests

BASE = "${base}"

# 1. A direct look-up: the knock-downs that raise SLC39A10, all datasets combined
answer = requests.get(f"{BASE}/api/v1/integrated/gene/SLC39A10", params={"top_n": 10}).json()
for row in answer["regulators"]["up"]:
    print(row["perturbation"], row["metaZ"], row["q"], row["contexts"])

# 2. A queued analysis: send the request, wait for the task, read the result
request = {
    "cell_line": "K562gwps",   # dataset id, from /api/v1/datasets
    "dataType": "pert",        # compare knock-downs ("genes": compare measured genes)
    "geneList": "ATF4;EIF2B1;EIF2B2;EIF2B3;EIF2B4;EIF2B5;EIF2S1;HSPA5;DDIT3",
    "processtype": "spearman",
}
task = requests.post(f"{BASE}/api/v1/analysis/correlation/cluster", json=request).json()
while True:
    status = requests.get(f"{BASE}/api/v1/tasks/{task['task_id']}").json()
    if status["status"] in ("SUCCESS", "FAILURE"):
        break
    time.sleep(1)
result = json.loads(status["task_result"])  # clustered correlation matrix`;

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
      <h2>A template script</h2>
      <p>
        Python with the <code>requests</code> package: a direct look-up (the knock-downs that raise a gene, all
        datasets combined) and a queued analysis (a clustered correlation map) that is sent, waited for and read.
      </p>
      <pre className={styles.codeBlock} data-testid="api-template">{pythonTemplate(base)}</pre>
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

  // Links of earlier releases (?demo=Heatmap, ?section=videos) open the tours
  const demo = String(params.get("demo") || "").toLowerCase();
  const wanted = params.get("section") || (demo === "api" ? "api" : demo ? "tours" : "guide");
  const asked = wanted === "videos" ? "tours" : wanted;
  const section = SECTIONS.some((item) => item.id === asked) ? asked : "guide";

  const open = (id) => {
    const next = new URLSearchParams();
    if (id !== "guide") next.set("section", id);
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
          {section === "tours" && <Tours />}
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
