// Pure helpers of the enrichment block (no React), shared by the panel, the
// heat map's cluster summary and the unit tests.
import { shortSetName } from "../../utils/integrated";

/** Fewest and most genes a list may have to be tested (the API's limits). */
export const MIN_GENES = 3;
export const MAX_GENES = 5000;

/** Libraries in the order the API tests them; short names for the page, full names in titles. */
export const LIBRARY_ORDER = ["hallmark", "reactome", "go_bp", "corum"];
export const LIBRARY_LABELS = { hallmark: "Hallmark", reactome: "Reactome", go_bp: "GO BP", corum: "CORUM" };
export const libraryLabel = (id, fallback) => LIBRARY_LABELS[id] || fallback || id;

/** −log10 of a q-value, finite when the API reports q = 0 (underflow). */
export const negLog10 = (value) => {
  const q = Number(value);
  if (!Number.isFinite(q) || q < 0) return NaN;
  return q > 0 ? -Math.log10(q) : 300;
};

const CONTROL = /^(non-?targeting|ntc|safe-?targeting|control)/i;

/**
 * Unique gene symbols of a list given as text ("A, B;C") or an array, with
 * the guide suffix ("RPL3_2") removed and non-targeting controls left out.
 */
export const listGenes = (value) => {
  const raw = Array.isArray(value) ? value : String(value || "").split(/[\s,;]+/);
  const seen = new Set();
  const genes = [];
  raw.forEach((entry) => {
    const text = String(entry ?? "").trim();
    if (!text || CONTROL.test(text)) return;
    const symbol = text.split("_")[0].trim().toUpperCase();
    if (symbol && !seen.has(symbol)) {
      seen.add(symbol);
      genes.push(symbol);
    }
  });
  return genes;
};

/**
 * The lists of a `genesets` object ({ name: genes }) that can be tested, and
 * those that cannot: { lists: [{ id, label, genes }], skipped: [{ name, count }] }.
 */
export const listOptions = (genesets) => {
  const lists = [];
  const skipped = [];
  if (!genesets || typeof genesets !== "object" || Array.isArray(genesets)) return { lists, skipped };
  Object.entries(genesets).forEach(([name, value]) => {
    const genes = listGenes(value);
    if (genes.length >= MIN_GENES && genes.length <= MAX_GENES) {
      lists.push({ id: name, label: `${name} (${genes.length})`, genes });
    } else if (genes.length > 0) {
      skipped.push({ name, count: genes.length });
    }
  });
  return { lists, skipped };
};

/** Why nothing can be tested, or "" when some list can. */
export const limitNotice = ({ lists, skipped }) => {
  if (lists.length > 0 || skipped.length === 0) return "";
  const range = `${MIN_GENES}–${MAX_GENES.toLocaleString("en-US")}`;
  if (skipped.length === 1) {
    const { name, count } = skipped[0];
    return `"${name}" has ${count} gene${count === 1 ? "" : "s"}. Enrichment is only run for lists of ${range} genes.`;
  }
  return `None of the ${skipped.length} gene lists has ${range} genes, so no enrichment is run.`;
};

/**
 * One row per enriched set of the chosen libraries, the most significant first:
 * { key, libraryId, library, set, name, overlap, setSize, fold, p, q, genes }.
 *   chosen  library ids to keep (all when omitted)
 */
export const enrichmentRows = (result, chosen) => {
  const keep = chosen ? new Set(chosen) : null;
  const rows = [];
  Object.entries(result?.libraries || {}).forEach(([libraryId, entry]) => {
    if (keep && !keep.has(libraryId)) return;
    (entry?.sets || []).forEach((row) => {
      rows.push({
        key: `${libraryId}:${row.set}`,
        libraryId,
        library: libraryLabel(libraryId, entry.name),
        libraryName: entry.name || libraryLabel(libraryId),
        set: row.set,
        name: shortSetName(row.set),
        overlap: row.overlap,
        setSize: row.setSize,
        fold: row.fold,
        p: row.p,
        q: row.q,
        genes: Array.isArray(row.genes) ? row.genes : [],
      });
    });
  });
  return rows.sort((a, b) => a.q - b.q || a.p - b.p || b.overlap - a.overlap);
};

const SORTERS = {
  q: (a, b) => a.q - b.q || a.p - b.p,
  fold: (a, b) => (b.fold ?? 0) - (a.fold ?? 0) || a.q - b.q,
  overlap: (a, b) => b.overlap - a.overlap || a.q - b.q,
  name: (a, b) => a.name.localeCompare(b.name),
  library: (a, b) => a.library.localeCompare(b.library) || a.q - b.q,
};

/** Rows whose set name, library or genes contain `filter`, in the chosen order. */
export const filterAndSort = (rows, { filter = "", sort = "q" } = {}) => {
  const needle = filter.trim().toUpperCase();
  const kept = needle
    ? rows.filter(
        (row) =>
          row.name.toUpperCase().includes(needle) ||
          row.library.toUpperCase().includes(needle) ||
          row.genes.some((gene) => gene.includes(needle))
      )
    : rows.slice();
  return kept.sort(SORTERS[sort] || SORTERS.q);
};

/** Rows of the exported table (all columns, genes joined). */
export const exportRows = (rows) =>
  rows.map((row) => ({
    library: row.libraryName,
    set: row.set,
    overlap: row.overlap,
    setSize: row.setSize,
    fold: row.fold,
    p: row.p,
    q: row.q,
    genes: row.genes.join(";"),
  }));

export const EXPORT_COLUMNS = [
  { accessorKey: "library", header: "Library" },
  { accessorKey: "set", header: "Gene set" },
  { accessorKey: "overlap", header: "Overlap" },
  { accessorKey: "setSize", header: "Set size" },
  { accessorKey: "fold", header: "Fold enrichment" },
  { accessorKey: "p", header: "p" },
  { accessorKey: "q", header: "q (BH, per library)" },
  { accessorKey: "genes", header: "Genes" },
];

/** The most significant set of a result over the chosen libraries, or null. */
export const bestSet = (result, chosen) => enrichmentRows(result, chosen)[0] || null;

const ENRICHR = "https://maayanlab.cloud/Enrichr";

/**
 * "Open in Enrichr": sends the list to Enrichr's addList (the only way to hand
 * it a list) and opens its result page. Called on a click only. The tab is
 * opened at once, so that the browser does not block it as a pop-up, and
 * pointed at the result when Enrichr answers. Rejects when Enrichr fails.
 */
export const openInEnrichr = async (genes, description = "GeneSetR list", { fetchImpl, openImpl } = {}) => {
  const doFetch = fetchImpl || ((...args) => fetch(...args));
  const doOpen = openImpl || ((...args) => window.open(...args));
  const tab = doOpen("about:blank", "_blank");
  if (tab) {
    try {
      tab.opener = null;
    } catch (error) {
      // a browser that does not allow it keeps the opener; nothing is passed to the tab anyway
    }
  }
  try {
    const form = new FormData();
    form.append("list", genes.join("\n"));
    form.append("description", description);
    const response = await doFetch(`${ENRICHR}/addList`, { method: "POST", body: form });
    if (!response.ok) throw new Error(`Enrichr answered ${response.status}`);
    const { shortId } = await response.json();
    if (!shortId) throw new Error("Enrichr did not return a list id");
    const url = `${ENRICHR}/enrich?dataset=${encodeURIComponent(shortId)}`;
    if (tab) tab.location.href = url;
    else doOpen(url, "_blank", "noopener");
    return url;
  } catch (error) {
    if (tab) tab.close();
    throw error;
  }
};

const entriesOfList = (value) =>
  (Array.isArray(value) ? value : String(value || "").split(/[\s,;]+/)).map((g) => String(g ?? "").trim()).filter(Boolean);

/**
 * Which lists may be enriched, given what is known about drug labels.
 * Drug labels must never reach Enrichr or the gene page, so:
 *
 *   genesets      { name: genes } as passed to the panel
 *   listKind      "genes" (measured genes: always genes), "perturbations"
 *                 or undefined (unknown: decided from the label tables)
 *   datasetIsDrug the lists come from a drug dataset (known from its registry kind)
 *   drugContext   a drug dataset is concerned (that one, or one in use)
 *   readiness     "ready" | "loading" | "failed": state of the label tables
 *   isDrug        (label) => true for a known drug label
 *
 * Returns { mode, genesets, removed }: mode "genes" (enrich `genesets`, from
 * which `removed` drug labels were taken out of mixed lists), "drugs" (lists
 * of drugs: no enrichment), "loading" or "failed" (cannot tell yet: nothing
 * is enriched or sent).
 */
export const drugGuard = (genesets, { listKind, datasetIsDrug = false, drugContext = false, readiness = "ready", isDrug = () => false } = {}) => {
  const source = genesets && typeof genesets === "object" && !Array.isArray(genesets) ? genesets : {};
  if (listKind === "genes") return { mode: "genes", genesets: source, removed: 0 };
  if (datasetIsDrug && listKind === "perturbations") return { mode: "drugs", genesets: {}, removed: 0 };
  if (!datasetIsDrug && !drugContext) return { mode: "genes", genesets: source, removed: 0 };
  if (readiness !== "ready") return { mode: readiness === "failed" ? "failed" : "loading", genesets: {}, removed: 0 };

  const kept = {};
  let removed = 0;
  let geneCount = 0;
  Object.entries(source).forEach(([name, value]) => {
    const entries = entriesOfList(value);
    const genes = entries.filter((label) => !isDrug(label));
    removed += entries.length - genes.length;
    geneCount += genes.length;
    if (genes.length > 0) kept[name] = genes;
  });
  // mostly drugs (unmatched labels are typos or controls): not a gene list
  if (removed > 0 && removed > geneCount) return { mode: "drugs", genesets: {}, removed };
  return { mode: "genes", genesets: kept, removed };
};

/**
 * The numbers behind the panel's summary, per library: the query genes in the
 * library's universe and the size of that universe differ between libraries
 * (each is restricted to the background genes it annotates).
 */
export const librarySummary = (result, chosen) => {
  const keep = chosen ? new Set(chosen) : null;
  return Object.entries(result?.libraries || {})
    .filter(([id]) => !keep || keep.has(id))
    .map(([id, entry]) => ({
      id,
      label: libraryLabel(id, entry?.name),
      queryGenes: entry?.queryGenes ?? 0,
      background: entry?.background ?? 0,
      tested: entry?.tested ?? 0,
    }));
};
