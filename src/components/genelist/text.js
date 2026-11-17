// Text handling of the gene-list box (components/genelist): normalisation of
// typed or pasted text, and replacing or removing entries.

/**
 * Gene signature ("A+B-C"). White space, commas, semicolons and new lines act
 * as "+", but never next to a minus sign: "A - B" stays "A-B" (B is
 * subtracted) instead of becoming "A+-+B", which the backend reads as "+B".
 */
export const normalizeSignatureText = (value) =>
  (value || "")
    .toString()
    .toUpperCase()
    .replaceAll(/NON-TARGETING_\d+/g, "")
    .replace(/[\s,;]+/g, "+")
    .replace(/\++/g, "+")
    .replace(/-+/g, "-")
    .replace(/\+?-\+?/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\+/, "");

/**
 * Plain gene list: one symbol per line. Separators are white space, commas,
 * semicolons and "+". A hyphen is part of the symbol (HLA-A, MT-CO1, NKX2-1)
 * unless the text is known to be a signature (`fromSignature`).
 * Duplicates are only removed when `dedupe` is set (paste / blur / load), never
 * while typing - otherwise "RPS3A" could not be typed after "RPS3".
 */
export const normalizeListText = (value, { dedupe = false, fromSignature = false } = {}) => {
  const separators = fromSignature ? /[\s,;+-]+/g : /[\s,;+]+/g;
  let lines = (value || "")
    .toString()
    .toUpperCase()
    .replaceAll(/NON-TARGETING_\d+/g, "")
    .replace(separators, "\n")
    .replace(/^\n+/, "")
    .split("\n")
    .map((v) => v.replace(/_.+/g, ""));

  if (dedupe) {
    const seen = new Set();
    const lastIndex = lines.length - 1;
    lines = lines.filter((v, i) => {
      if (v === "") return i === lastIndex; // keep a trailing new line only
      if (seen.has(v)) return false;
      seen.add(v);
      return true;
    });
  }
  return lines.join("\n");
};

/**
 * Bring a value that comes from outside (Redux, saved list) into the form of the current mode.
 * `keepHyphens`: the list holds drug ids ("5-FLUOROURACIL"), a hyphen is never an operator.
 */
export const toModeText = (value, isGeneSignature, keepHyphens = false) => {
  const text = (value || "").toString();
  if (isGeneSignature) return normalizeSignatureText(text);
  // A "+" can only come from a gene signature: split its operators as well
  return normalizeListText(text, { dedupe: true, fromSignature: !keepHyphens && text.includes("+") });
};

/**
 * Replace (or, with an empty replacement, remove) whole entries of the box.
 * `oldSymbols`: one name or a list; `newSymbols`: a list of the same length
 * (pairwise) or one replacement for all of them.
 * Only whole entries are touched: removing "HLA" leaves "HLA-A" alone. In a list
 * the entries are the lines (a replacement already in the list is not added twice);
 * in a signature the genes between the "+" / "-" operators, keeping each gene's sign.
 */
export const replaceEntries = (text, oldSymbols, newSymbols, { isGeneSignature = false } = {}) => {
  const olds = [].concat(oldSymbols ?? []).map((s) => String(s).trim().toUpperCase());
  const pairwise = Array.isArray(oldSymbols) && Array.isArray(newSymbols) && newSymbols.length === oldSymbols.length;
  const single = typeof newSymbols === "string" ? newSymbols : Array.isArray(newSymbols) ? newSymbols[0] ?? "" : "";
  const mapping = new Map(
    olds.map((old, i) => [old, String((pairwise ? newSymbols[i] : single) ?? "").trim().toUpperCase()])
  );
  const swap = (entry) => (mapping.has(entry) ? mapping.get(entry) : entry);

  if (isGeneSignature) {
    const tokens = String(text || "").toUpperCase().replace(/\s/g, "").match(/[+-]?[^+-]+/g) || [];
    return tokens
      .map((token) => {
        const sign = token[0] === "-" ? "-" : "+";
        const next = swap(token.replace(/^[+-]/, ""));
        return next ? sign + next : "";
      })
      .join("")
      .replace(/^\+/, "");
  }

  const seen = new Set();
  const lines = [];
  String(text || "")
    .split("\n")
    .forEach((line) => {
      const entry = line.trim().toUpperCase();
      if (!entry) return;
      const next = swap(entry);
      if (next && !seen.has(next)) {
        seen.add(next);
        lines.push(next);
      }
    });
  return lines.join("\n");
};

/** `count` different items of `items` at random (all of them when there are fewer). */
export const pickRandom = (items, count, random = Math.random) => {
  const pool = [...items];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
};
