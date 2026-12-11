import React, { useEffect, useMemo, useState } from "react";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaExclamationTriangle,
  FaInfoCircle,
} from "react-icons/fa";
import { useLocation } from "react-router-dom";
import { hasTour, startTour } from "../tour";
import styles from "./ui.module.scss";
import { divergingStyle } from "../../utils/palette";
import { usePalette, useTheme } from "../../utils/theme";
import { usePageResult } from "../../store/results/usePageResult";

const cx = (...names) => names.filter(Boolean).join(" ");

/** Class names of ui.module.scss, for elements that only need the look
 *  (`uiStyles.table`, `uiStyles.tableScroll`, `uiStyles.num`, `uiStyles.muted`,
 *  `uiStyles.chartFrame`, `uiStyles.sectionTitle`). */
export const uiStyles = styles;

/** Row of toolbar controls with consistent spacing. */
export const Toolbar = ({ className, children, ...rest }) => (
  <div className={cx(styles.toolbar, className)} {...rest}>
    {children}
  </div>
);

/**
 * The one button style for chart and table toolbars.
 * variant: "default" (outlined), "primary" (filled) or "ghost" (text only);
 * size: "md" or "sm"; `active` marks a pressed toggle.
 */
export const ToolbarButton = ({
  variant = "default",
  size = "md",
  icon = null,
  active = false,
  className,
  children,
  type = "button",
  ...rest
}) => (
  <button
    type={type}
    className={cx(
      styles.button,
      variant === "primary" && styles.primary,
      variant === "ghost" && styles.ghost,
      size === "sm" && styles.small,
      active && styles.active,
      className
    )}
    aria-pressed={active || undefined}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

/**
 * Legend for charts whose colours are computed per point (so the chart
 * library cannot draw one itself).
 * items: [{ label, color, line?: "solid" | "dashed" | "dotted" }]
 */
export const ChartLegend = ({ items = [], note, label = "Chart legend" }) => (
  <div className={styles.legend} aria-label={label}>
    {items.map((item) => (
      <span key={item.label} className={styles.legendItem}>
        {item.line ? (
          <span
            className={styles.legendLine}
            style={{ borderTop: `3px ${item.line} ${item.color}` }}
          />
        ) : (
          <span className={styles.legendDot} style={{ background: item.color }} />
        )}
        {item.label}
      </span>
    ))}
    {note && <span className={styles.legendNote}>{note}</span>}
  </div>
);

/** Message for a table or chart that has nothing to show. */
export const EmptyState = ({ title, hint, children }) => (
  <div className={styles.empty} role="status">
    <div className={styles.emptyTitle}>{title}</div>
    {hint && <div className={styles.emptyHint}>{hint}</div>}
    {children}
  </div>
);

const NOTICE_ICONS = {
  info: FaInfoCircle,
  success: FaCheckCircle,
  warning: FaExclamationTriangle,
  danger: FaExclamationCircle,
};

/**
 * Coloured box for a tip, a state or a problem.
 * kind: "info" | "success" | "warning" | "danger"
 */
export const Notice = ({ kind = "info", title, className, style, children }) => {
  const Icon = NOTICE_ICONS[kind] || FaInfoCircle;
  return (
    <div
      className={cx(styles.notice, styles[kind] || styles.info, className)}
      style={style}
      role={kind === "danger" ? "alert" : "status"}
    >
      <Icon className={styles.noticeIcon} size={14} aria-hidden="true" />
      <div className={styles.noticeBody}>
        {title && <strong>{title} </strong>}
        {children}
      </div>
    </div>
  );
};

/**
 * Bordered surface for a chart, a table or a group of controls.
 * `title`, `subtitle` and `actions` make a header row; `flush` removes the
 * padding of the body (for tables and charts that go edge to edge).
 */
export const Panel = ({ title, subtitle, actions, flush = false, className, bodyClassName, children, ...rest }) => (
  <section className={cx(styles.panel, className)} {...rest}>
    {(title || actions) && (
      <div className={styles.panelHeader}>
        <h3 className={styles.panelTitle}>
          {title}
          {subtitle && <span className={styles.panelSubtitle}>{subtitle}</span>}
        </h3>
        {actions && <Toolbar>{actions}</Toolbar>}
      </div>
    )}
    <div className={cx(styles.panelBody, flush && styles.panelFlush, bodyClassName)}>{children}</div>
  </section>
);

/**
 * Header of a page: an H1 and one short paragraph in plain words, as on the
 * pages without the sidebar.
 *   description  text, or an array: the first entry is the lead paragraph,
 *                the others go into the folded "More about this page" block
 *   features     short lines, also in the folded block
 *   children     shown under the lead (a notice, a mode switch, ...)
 * `expanded`, `onChange` and `defaultExpanded` are accepted for older callers
 * and ignored: the header no longer folds.
 */
// eslint-disable-next-line no-unused-vars
export const ModuleIntro = ({ title, description, features = [], expanded, onChange, defaultExpanded, children }) => {
  const [lead, ...more] = [].concat(description || []).filter(Boolean);
  const hasMore = more.length > 0 || features.length > 0;
  // With a result on screen the header shrinks to its title, so the chart or
  // table starts near the top; the description moves into the folded block.
  const { hasResult, running, previewKey } = usePageResult();
  const compact = hasResult && !running;
  return (
    <header className={cx(styles.intro, compact && styles.introCompact)} data-compact={compact || undefined} data-tour="intro">
      <div className={styles.introHead}>
        <h1 className={styles.introTitle}>{title}</h1>
        <TourLink />
      </div>
      {lead && !compact && <p className={styles.introLead}>{lead}</p>}
      {(hasMore || (compact && lead)) && (
        <details className={styles.introMore}>
          <summary>{compact ? "About this page" : "More about this page"}</summary>
          {compact && lead && <p>{lead}</p>}
          {more.map((text, index) => (
            <p key={index}>{text}</p>
          ))}
          {features.length > 0 && (
            <ul>
              {features.map((feature, index) => (
                <li key={index}>{feature}</li>
              ))}
            </ul>
          )}
        </details>
      )}
      {!hasResult && !running && previewKey && (
        <button
          type="button"
          className={cx(styles.button, styles.primary, styles.openSettings)}
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SETTINGS_EVENT))}
        >
          Open the settings
        </button>
      )}
      {children}
    </header>
  );
};

/** Name of the window event that opens the settings sidebar on a small screen. */
export const OPEN_SETTINGS_EVENT = "genesetr:open-settings";

const PREVIEW_CAPTIONS = {
  correlation: "Correlation map of the Mediator complex in K562: subunits of one module cluster together.",
  dr: "The Mediator subunits on a PCA map, with the clusters found on it.",
  heatmap: "z-scores of the Mediator genes under the knock-down of each subunit.",
  genesignature: "Every knock-down scored by an unfolded-protein-response signature; HSPA5 stands out.",
  "deregulated-genes": "Genes that the knock-downs of the Mediator subunits change in common.",
  expressionanalyzer: "One gene from both sides: what its knock-down changes and what changes it.",
  "multidataset-comparison": "The effects of one gene side by side in the genome-wide datasets.",
  pathfinder: "Knock-down paths between the subunits of the Mediator complex.",
  "gene-regulation": "The network around ATF4: the knock-downs that change it and the genes it changes.",
};

/**
 * What a result of this page looks like, shown before the first run: a
 * screenshot of the page's own example (one picture per theme). Nothing is
 * shown when the picture is missing.
 */
export const ModulePreview = () => {
  const { hasResult, running, previewKey } = usePageResult();
  const theme = useTheme() === "dark" ? "dark" : "light";
  const [missing, setMissing] = useState(false);
  if (missing || hasResult || running || !previewKey) return null;
  return (
    <figure className={styles.preview} data-testid="module-preview">
      <figcaption>
        <strong>Example result.</strong> {PREVIEW_CAPTIONS[previewKey]} Load it with the Example button of the gene
        list in the settings.
      </figcaption>
      <img
        key={theme}
        src={`${process.env.PUBLIC_URL}/images/modules/${previewKey}-${theme}.jpg`}
        alt=""
        loading="lazy"
        onError={() => setMissing(true)}
      />
    </figure>
  );
};

/**
 * A number on the red (up) / blue (down) scale of the tables, with a text
 * colour that stays readable on the fill. `as` is the element ("span", "td").
 */
export const DivergingValue = ({ value, limit, as: Tag = "span", className, style, children, ...rest }) => {
  const p = usePalette();
  return (
    <Tag className={className} style={{ ...divergingStyle(value, limit, p), ...style }} {...rest}>
      {children}
    </Tag>
  );
};

/**
 * Starts the guided tour of the module page on screen (steps in
 * components/tour/tours.js). Renders nothing on a page without a tour.
 */
export const TourLink = ({ children = "Show me how" }) => {
  const { pathname } = useLocation();
  if (!hasTour(pathname)) return null;
  return (
    <button type="button" className={styles.tourLink} data-testid="tour-link" onClick={() => startTour(pathname)}>
      {children}
    </button>
  );
};

/**
 * Title of a page without the settings sidebar: the H1 given as child and,
 * when the page has a guided tour, "Show me how" beside it.
 */
export const TitleRow = ({ children }) => (
  <div className={styles.introHead} data-tour="intro">
    {children}
    <TourLink />
  </div>
);

/** Small rounded label. tone: "default" | "accent" | "up" | "down"; `label` is a muted prefix. */
export const Badge = ({ tone = "default", label, title, children }) => (
  <span
    className={cx(
      styles.badge,
      tone === "accent" && styles.badgeAccent,
      tone === "up" && styles.badgeUp,
      tone === "down" && styles.badgeDown
    )}
    title={title}
  >
    {label && <span className={styles.badgeKey}>{label}:</span>}
    {children}
  </span>
);

/**
 * The one tab style of the application: a row of pills, the selected one
 * filled. Takes the same props as the UI library's `Tabs`
 * (`value` = { value, label } or a plain value, `options`, `onChange` with an
 * event-like `{ target: { value, label } }`), so it can replace it in place.
 */
export const PillTabs = ({ name, value, options = [], onChange, label, className }) => {
  const current = value && typeof value === "object" ? value.value : value;
  return (
    <div className={cx(styles.pillTabs, className)} role="tablist" aria-label={label || name}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="tab"
          disabled={option.disabled}
          aria-selected={option.value === current}
          className={cx(styles.pillTab, option.value === current && styles.pillTabActive)}
          onClick={() => onChange && onChange({ target: { name, value: option.value, label: option.label } })}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
};

/**
 * Menu of the sections of a long page; it stays in view while the page
 * scrolls. sections: [{ id, label }] - `id` is the id of the section element.
 */
export const SectionNav = ({ sections = [], label = "Sections of this page" }) => {
  const [present, setPresent] = useState(null);
  const key = sections.filter(Boolean).map((section) => section.id).join("|");
  useEffect(() => {
    // Sections that fetch their own data appear later, or not at all
    const check = () => {
      const ids = key.split("|").filter((id) => {
        const element = document.getElementById(id);
        return element && element.offsetHeight > 0;
      });
      setPresent((before) => (before && before.join("|") === ids.join("|") ? before : ids));
    };
    check();
    const timer = window.setInterval(check, 1000);
    return () => window.clearInterval(timer);
  }, [key]);
  const visible = sections.filter(Boolean).filter((section) => !present || present.includes(section.id));
  if (visible.length < 2) return null;
  const go = (event, id) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <nav className={styles.sectionNav} aria-label={label}>
      {visible.map((section) => (
        <a key={section.id} href={`#${section.id}`} onClick={(event) => go(event, section.id)}>
          {section.label}
        </a>
      ))}
    </nav>
  );
};

/**
 * Text that is folded away under a one-line summary: the method behind a
 * table, how a number is calculated. Keeps pages short above their controls.
 */
export const Explainer = ({ summary = "How this is calculated", children, className }) => (
  <details className={cx(styles.explainer, className)}>
    <summary>{summary}</summary>
    <div className={styles.explainerBody}>{children}</div>
  </details>
);

/** Whether a row's text (a string or a list of strings) contains the (lower-case) query. */
const rowMatches = (text, needle) => {
  if (text == null) return false;
  if (Array.isArray(text)) return text.some((part) => rowMatches(part, needle));
  return String(text).toLowerCase().includes(needle);
};

/**
 * Rows of a list that contain a typed text, with their positions in the whole
 * list (for rank columns). `textOf(row)` gives the text to search, a string or
 * a list of strings (name, member genes...). Without `textOf` nothing is
 * filtered.
 */
/** `rowMatches` for a typed query; an empty query matches every row. */
export const matchesSearch = (text, query) => {
  const needle = (query || "").trim().toLowerCase();
  return !needle || rowMatches(text, needle);
};

export const useRowSearch = (list, textOf, query) => {
  const needle = (query || "").trim().toLowerCase();
  return useMemo(() => {
    const all = list || [];
    const indices = [];
    all.forEach((row, index) => {
      if (!needle || !textOf || rowMatches(textOf(row), needle)) indices.push(index);
    });
    return indices;
    // textOf is usually an inline function; the list and the query decide the answer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, needle]);
};

/**
 * One page of a list: `{ rows, ranks, page, pages, start, setPage, total,
 * query, setQuery }`. Returns to the first page when the list, the page size
 * or the search changes. Without a page size the whole list is one page.
 *
 *   textOf   (row) => text the search box looks in (see `useRowSearch`);
 *            give it to offer a `TableSearch` over the table
 *   query    a search shared by several tables (their own box is then not used)
 *
 * `ranks[i]` is the position of `rows[i]` in the whole list, so rank columns
 * keep their numbers while a search is active; `total` counts the matches.
 */
export const usePaged = (list, pageSize, textOf, sharedQuery) => {
  const all = list || [];
  const [page, setPage] = useState(0);
  const [ownQuery, setQuery] = useState("");
  const query = sharedQuery !== undefined ? sharedQuery : ownQuery;
  const matched = useRowSearch(all, textOf, query);
  const size = pageSize > 0 ? pageSize : matched.length || 1;
  const pages = Math.max(1, Math.ceil(matched.length / size));
  useEffect(() => setPage(0), [list, pageSize, query]);
  const current = Math.min(page, pages - 1);
  const start = current * size;
  const ranks = matched.slice(start, start + size);
  return {
    rows: ranks.map((index) => all[index]),
    ranks,
    page: current,
    pages,
    start,
    setPage,
    total: matched.length,
    all: all.length,
    query: query.trim(),
    setQuery,
  };
};

/**
 * Search box over a table: "Find a gene", and how many rows match. Give it
 * the answer of `usePaged` (`paging`), or `value`, `onChange`, `count` and
 * `total` for a search shared by several tables. Shown only when the table
 * has more than `minRows` rows.
 */
export const TableSearch = ({
  paging,
  value,
  onChange,
  count,
  total,
  noun = "rows",
  placeholder = "Find a gene",
  label,
  minRows = 10,
  testId,
  className,
}) => {
  const text = paging ? paging.query : (value || "").trim();
  const raw = paging ? undefined : value;
  const all = paging ? paging.all : total;
  const matches = paging ? paging.total : count;
  const [typed, setTyped] = useState(raw ?? "");
  const shown = raw !== undefined ? raw : typed;
  if (!all || all <= minRows) return null;
  const change = (next) => {
    if (paging) paging.setQuery(next);
    else onChange?.(next);
    setTyped(next);
  };
  return (
    <div className={cx(styles.tableSearch, className)} data-testid={testId}>
      <input
        type="search"
        className={styles.tableSearchInput}
        value={paging ? typed : shown}
        placeholder={placeholder}
        aria-label={label || placeholder}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && (paging ? typed : shown)) {
            event.preventDefault();
            change("");
          }
        }}
      />
      {text && (
        <span className={styles.tableSearchCount} role="status">
          {matches === 0
            ? `No ${noun} match “${text}” among these ${all.toLocaleString("en-US")}`
            : `${matches.toLocaleString("en-US")} of ${all.toLocaleString("en-US")} ${noun} match`}
        </span>
      )}
    </div>
  );
};

/**
 * Page buttons under a table: "21–40 of 200 genes  ‹ 1 2 3 … 10 ›". Hidden
 * when everything fits on one page. Takes the answer of `usePaged`.
 */
export const Pager = ({ paging, total, noun = "rows", label = "Pages", testId }) => {
  const { page, pages, start, rows, setPage } = paging;
  if (pages <= 1) return null;
  // first, last and the pages around the current one
  const shown = [];
  for (let i = 0; i < pages; i += 1) {
    if (i === 0 || i === pages - 1 || Math.abs(i - page) <= 1) shown.push(i);
    else if (shown[shown.length - 1] !== "gap") shown.push("gap");
  }
  return (
    <nav className={styles.pager} aria-label={label} data-testid={testId}>
      <span className={styles.pagerCount} aria-live="polite">
        {(start + 1).toLocaleString("en-US")}–{(start + rows.length).toLocaleString("en-US")} of{" "}
        {(paging.query ? paging.total : total ?? paging.total).toLocaleString("en-US")} {paging.query ? `matching ${noun}` : noun}
      </span>
      <span className={styles.pagerButtons}>
        <button type="button" className={styles.pagerButton} disabled={page === 0} aria-label="Previous page" onClick={() => setPage(page - 1)}>
          ‹
        </button>
        {shown.map((entry, index) =>
          entry === "gap" ? (
            <span key={`gap${index}`} className={styles.pagerGap} aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              className={cx(styles.pagerButton, entry === page && styles.pagerCurrent)}
              aria-current={entry === page ? "page" : undefined}
              aria-label={`Page ${entry + 1}`}
              onClick={() => setPage(entry)}
            >
              {entry + 1}
            </button>
          )
        )}
        <button type="button" className={styles.pagerButton} disabled={page >= pages - 1} aria-label="Next page" onClick={() => setPage(page + 1)}>
          ›
        </button>
      </span>
    </nav>
  );
};
