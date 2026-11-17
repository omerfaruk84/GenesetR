import { get } from '../../store/safeIdb';
import { SERVER_ADDRESS } from '../../store/api/config';
import { fetchHugoGenes, updateGeneLists } from '../../store/api';

const isDevEnv = process.env.NODE_ENV !== "production";
const debugLog = (...args) => {
  if (isDevEnv) {
    console.log(...args);
  }
};

// Answers of this page visit: a name looked up once is not asked for again.
// name -> { symbol, names } (names: every name of the gene), or null when unknown.
const resolvedNames = new Map();

/**
 * Look the names up with our own API (POST /api/v1/genes/resolve): the approved
 * symbol (previous HGNC symbols and unique aliases are translated) and every name
 * the gene has had. Gene lists are not sent to an outside service, and nothing is
 * stored beyond the page visit.
 * Returns { info: Map name -> {symbol, names}, failed: Set of names that could not be asked }.
 */
async function resolveGeneNames(genes) {
  const info = new Map();
  const failed = new Set();
  const ask = [];
  for (const gene of genes) {
    if (resolvedNames.has(gene)) {
      const found = resolvedNames.get(gene);
      if (found) info.set(gene, found);
    } else {
      ask.push(gene);
    }
  }
  for (let start = 0; start < ask.length; start += 2000) {
    const part = ask.slice(start, start + 2000);
    try {
      const response = await fetch(`${SERVER_ADDRESS}/api/v1/genes/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ symbols: part }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const answer = await response.json();
      const symbols = answer?.symbols || {};
      const names = answer?.names || {};
      for (const gene of part) {
        const symbol = symbols[gene] ? String(symbols[gene]).toUpperCase() : null;
        const entry = symbol
          ? {
              symbol,
              names: [...new Set([symbol, ...(names[gene] || []).map((n) => String(n).toUpperCase())])],
            }
          : null;
        resolvedNames.set(gene, entry);
        if (entry) info.set(gene, entry);
      }
    } catch (error) {
      // Not "unknown": the names could not be checked (reported as such)
      part.forEach((gene) => failed.add(gene));
      debugLog(`Could not resolve gene names: ${error.message}`);
    }
  }
  return { info, failed };
}

/** Approved symbol for each name whose approved symbol differs (kept for callers of the old API). */
async function getAliasesForGeneList(genes) {
  const { info } = await resolveGeneNames(genes);
  const aliases = new Map();
  info.forEach((entry, gene) => {
    if (entry.symbol !== gene) aliases.set(gene, entry.symbol);
  });
  return aliases;
}

/** The entries of the box: one per line, or the genes of a signature formula ("A+B-C"). */
function splitEntries(text, isGeneSignature) {
  const value = String(text || "").toUpperCase();
  const parts = isGeneSignature
    ? value.replace(/\s/g, "").split(/[+-]/)
    : value.split(/[\r\n]+/).map((entry) => entry.trim());
  return parts.filter((entry) => entry.length > 0);
}

/**
 * Pure part of the check: what to tell the user about `genes`.
 *  known  - Set of labels of the selected dataset(s)
 *  hugo   - Set of approved symbols (upper case), or null when not available
 *  info   - Map name -> {symbol, names} from resolveGeneNames
 *  failed - Set of names the lookup could not answer
 * A name is fine when it is a label of the dataset, or another name of a gene the
 * dataset holds under an older or newer HGNC symbol (the analyses accept every one
 * of them). An alias whose gene is in the dataset is offered as a replacement.
 */
function classifyGenes({ genes, known, hugo = null, info = new Map(), failed = new Set(), isPerturbationList = true }) {
  const notFound = [...new Set(genes)].filter((gene) => !known.has(gene));
  const suggestions = [];
  const notInData = [];
  const unknown = [];
  const aliasFrom = [];
  const aliasTo = [];
  const unchecked = [];

  for (const gene of notFound) {
    const hit = info.get(gene);
    if (hit) {
      const inData = hit.names.some((name) => known.has(name));
      if (!inData) {
        notInData.push(gene);
      } else if (!hit.names.includes(gene)) {
        // An alias: the analyses only translate HGNC symbols, so offer the symbol
        aliasFrom.push(gene);
        aliasTo.push(hit.symbol);
        suggestions.push({ type: "SingleAlias", alias: hit.symbol, genes: [{ hugoGeneSymbol: gene }] });
      }
      // else: a previous or current symbol of a gene in the dataset - accepted as typed
    } else if (hugo && hugo.has(gene)) {
      notInData.push(gene);
    } else if (failed.has(gene)) {
      unchecked.push(gene);
    } else {
      unknown.push(gene);
      suggestions.push({ type: "SingleNotExists", alias: [], genes: gene });
    }
  }

  if (notInData.length > 0) {
    suggestions.push({
      type: isPerturbationList ? "Not among targets" : "Not among detected",
      alias: [],
      genes: [{ hugoGeneSymbol: notInData }],
    });
  }
  if (unknown.length > 2) {
    suggestions.push({
      type: isPerturbationList ? "Not exists targets" : "Not exists detected",
      alias: [],
      genes: [{ hugoGeneSymbol: unknown }],
    });
  }
  if (aliasFrom.length > 2) {
    suggestions.push({
      type: isPerturbationList ? "Alias targets" : "Alias detected",
      alias: aliasTo,
      genes: [{ hugoGeneSymbol: aliasFrom }],
    });
  }
  if (unchecked.length > 0) {
    suggestions.push({ type: "Unchecked", alias: [], genes: [{ hugoGeneSymbol: unchecked }] });
  }
  return suggestions;
}

const usableSet = (value) => value instanceof Set && value.size > 0;

/** Union of the label sets of the datasets; downloads the ones that are missing first. */
async function loadLabels(datasetIds, extension) {
  const read = () => Promise.all(datasetIds.map((id) => get("geneList_" + id + extension)));
  let sets = await read();
  if (sets.some((value) => !usableSet(value))) {
    // First visit or a new dataset: wait for the download instead of giving up
    await Promise.all(datasetIds.map((id) => updateGeneLists(id)));
    sets = await read();
  }
  const usable = sets.filter(usableSet);
  if (usable.length === 0) return null;
  if (usable.length === 1) return usable[0];
  const union = new Set();
  usable.forEach((set) => set.forEach((label) => union.add(label)));
  return union;
}

async function loadHugo() {
  let hugo = await get("allHugoGenes");
  if (!usableSet(hugo)) {
    await fetchHugoGenes();
    hugo = await get("allHugoGenes");
  }
  return usableSet(hugo) ? hugo : null;
}

/**
 * Check the entries of a gene-list box against the selected dataset(s).
 * `datasets`: one dataset id or several (multi-dataset pages: an entry is fine
 * when any of them holds it).
 */
async function checkGenes(currentGenes, isPerturbationList, datasets, isGeneSignature, { drugMode = false } = {}) {
  const datasetIds = [...new Set([].concat(datasets || []).filter(Boolean))];
  const isEmpty = String(currentGenes || "").trim().length < 1;
  const extension = !isPerturbationList || isGeneSignature ? "_genes" : "_perturb";
  const known = datasetIds.length > 0 ? await loadLabels(datasetIds, extension) : null;
  if (!known) {
    debugLog("No label list for", datasetIds, extension);
    return { validatingGenes: false, isEmpty, suggestions: Error() };
  }

  const genes = splitEntries(currentGenes, isGeneSignature);

  // Treatments of a drug dataset are checked against the dataset only:
  // drug ids are not gene symbols, so no HGNC or alias lookup.
  if (drugMode) {
    const notFound = [...new Set(genes)].filter((gene) => !known.has(gene));
    return {
      validatingGenes: false,
      isEmpty,
      suggestions:
        notFound.length > 0
          ? [{ type: "Not among drugs", alias: [], genes: [{ hugoGeneSymbol: notFound }] }]
          : [],
    };
  }

  const notFound = [...new Set(genes)].filter((gene) => !known.has(gene));
  const [hugo, lookup] = await Promise.all([
    notFound.length > 0 ? loadHugo() : null,
    notFound.length > 0 ? resolveGeneNames(notFound) : { info: new Map(), failed: new Set() },
  ]);

  return {
    validatingGenes: false,
    isEmpty,
    multipleDatasets: datasetIds.length > 1,
    suggestions: classifyGenes({
      genes,
      known,
      hugo,
      info: lookup.info,
      failed: lookup.failed,
      isPerturbationList,
    }),
  };
}

export { getAliasesForGeneList, checkGenes, classifyGenes, splitEntries, resolveGeneNames };
