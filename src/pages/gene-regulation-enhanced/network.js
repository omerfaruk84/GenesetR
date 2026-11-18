/**
 * The gene regulation network as the page shows it: parsing the API result
 * (expandGeneEnhanced / expandGene), plain-language labels for the link
 * types, and the filters that apply without a new request.
 *
 * API type codes (kept for compatibility, never shown):
 *   UPR / UNR  perturbation lowers / raises the gene        (upstream)
 *   DPR / DNR  gene lowered / raised by the gene's perturbation (downstream)
 *   DPC / DNC  perturbation profile correlates +/- with the gene's
 *   "A_B"      link among neighbours from group A to group B (order 2)
 * The labels say what the data show ("lowers", "raises"), which holds for
 * knock-down and activation screens alike. Which second-order links count as
 * agreeing with the path through the gene does depend on the screen: the API
 * flips the expected sign for activation datasets ("perturbationEffect":
 * "gain"; meta.secondOrderConvention is "loss", "gain" or "mixed").
 */

const FAMILY_OF_CODE = { UPR: "up", UNR: "up", DPR: "down", DNR: "down", DPC: "corr", DNC: "corr" };
const FAMILY_OF_CATEGORY = { 0: "up", 1: "up", 2: "down", 3: "down", 4: "corr" };
const FAMILY_OF_GROUP = {
  upstream_lowers: "up",
  upstream_raises: "up",
  downstream_lowered: "down",
  downstream_raised: "down",
  correlated: "corr",
};

const SHORT = {
  UPR: "upstream (lowers)",
  UNR: "upstream (raises)",
  DPR: "downstream (lowered)",
  DNR: "downstream (raised)",
};

/** Plain label of a link type, e.g. "Upstream: lowers ATF4". */
export const linkLabel = (edge, gene = "gene") => {
  const type = String(edge?.Type || "");
  const kind = edge?.Type2 === "Corr" ? "Corr" : "Exp";
  switch (type) {
    case "UPR":
      return `Upstream: lowers ${gene}`;
    case "UNR":
      return `Upstream: raises ${gene}`;
    case "DPR":
      return `Downstream: lowered by ${gene}`;
    case "DNR":
      return `Downstream: raised by ${gene}`;
    case "DPC":
      return "Correlated perturbation: similar profile";
    case "DNC":
      return "Correlated perturbation: opposite profile";
    default: {
      const [from, to] = type.split("_");
      if (kind === "Corr") {
        return `Among neighbours: ${(edge?.value ?? 0) >= 0 ? "similar" : "opposite"} profiles`;
      }
      if (SHORT[from] && SHORT[to]) return `Among neighbours: ${SHORT[from]} → ${SHORT[to]}`;
      return "Among neighbours";
    }
  }
};

/** Plain description of a node's role, e.g. "Upstream: its perturbation lowers ATF4". */
export const nodeRole = (node, gene = "gene") => {
  if (!node) return "";
  if (node.seed || node.id === gene) return "Gene of interest";
  switch (node.category) {
    case 0:
      return `Upstream: its perturbation lowers ${gene}`;
    case 1:
      return `Upstream: its perturbation raises ${gene}`;
    case 2:
      return `Downstream: lowered when ${gene} is perturbed`;
    case 3:
      return `Downstream: raised when ${gene} is perturbed`;
    case 4:
      return `Correlated perturbation (profile like ${gene}'s)`;
    default:
      return "Neighbour";
  }
};

/** Legend entries of the node groups, in category order (colours are added by the chart). */
export const NODE_GROUPS = [
  { category: 0, label: (gene) => `Upstream: lowers ${gene}` },
  { category: 1, label: (gene) => `Upstream: raises ${gene}` },
  { category: 2, label: (gene) => `Downstream: lowered by ${gene}` },
  { category: 3, label: (gene) => `Downstream: raised by ${gene}` },
  { category: 4, label: () => "Correlated perturbation" },
];

const parseMaybe = (value) => {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch (e) {
      return null;
    }
  }
  return value;
};

/**
 * { nodes, edges, meta } from a task result (object, JSON text, or
 * { task_result }), or null. Edges get `source`, `target`, `order`; self-links
 * and non-finite values are dropped; the seed is marked.
 */
export const parseNetwork = (raw) => {
  const outer = parseMaybe(raw);
  const graph = outer?.nodes && outer?.edges ? outer : parseMaybe(outer?.task_result);
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return null;
  const meta = graph.meta || {};
  const nodeMap = new Map();
  graph.nodes.forEach((n) => nodeMap.set(String(n.id), { ...n, id: String(n.id) }));
  // older results do not mark the seed: it is the node without a category
  const seed = meta.gene || graph.nodes.find((n) => n.seed)?.id || graph.nodes.find((n) => n.category == null)?.id;
  if (seed && nodeMap.has(String(seed))) nodeMap.get(String(seed)).seed = true;

  const best = new Map();
  graph.edges.forEach((e) => {
    const source = String(e.source ?? e.From ?? "");
    const target = String(e.target ?? e.To ?? "");
    const value = Number(e.value);
    if (!source || !target || source === target || !Number.isFinite(value)) return;
    const Type2 = e.Type2 === "Corr" ? "Corr" : "Exp";
    const Type = String(e.Type || "");
    const order = e.order ?? (FAMILY_OF_CODE[Type] ? 1 : 2);
    const id = e.id || `${source}+${Type2}+${target}`;
    const key = `${source}|${target}|${Type2}`;
    const current = best.get(key);
    if (!current || Math.abs(value) > Math.abs(current.value)) {
      best.set(key, { ...e, id, source, target, value, Type, Type2, order });
    }
    if (!nodeMap.has(source)) nodeMap.set(source, { id: source });
    if (!nodeMap.has(target)) nodeMap.set(target, { id: target });
  });
  return { nodes: Array.from(nodeMap.values()), edges: Array.from(best.values()), meta, seed: seed ? String(seed) : null };
};

const familiesOfNode = (node) => {
  const families = new Set();
  (node.groups || []).forEach((g) => FAMILY_OF_GROUP[g] && families.add(FAMILY_OF_GROUP[g]));
  if (!families.size && FAMILY_OF_CATEGORY[node.category]) families.add(FAMILY_OF_CATEGORY[node.category]);
  return families;
};

const codeFamily = (code) => (code?.startsWith("U") ? "up" : code?.startsWith("D") ? "down" : null);

/** Distinct neighbours of every node over `edges`. */
export const neighbourCounts = (edges) => {
  const neighbours = new Map();
  const add = (a, b) => {
    if (!neighbours.has(a)) neighbours.set(a, new Set());
    neighbours.get(a).add(b);
  };
  edges.forEach((e) => {
    add(e.source, e.target);
    add(e.target, e.source);
  });
  const counts = {};
  neighbours.forEach((set, id) => {
    counts[id] = set.size;
  });
  return counts;
};

/**
 * The part of the network the display settings let through:
 *   showUpstream / showDownstream / showCorrelated  first-order links of that
 *     kind, and the neighbours that belong only to hidden kinds (with their
 *     links among neighbours);
 *   showSecondOrder  links among neighbours (both ends must be shown);
 *   hideNonspecific  nodes flagged nonspecific by the API (never the seed);
 *   minNeighbours    nodes with fewer distinct neighbours (never the seed),
 *                    repeated until every remaining node has enough;
 *   simplifiedView   only the links of the gene of interest.
 * Nodes left without links are dropped (the seed stays). Every node gets
 * `neighbourCount`: its distinct neighbours among the shown nodes.
 */
export const visibleNetwork = (network, settings = {}) => {
  if (!network) return null;
  const seed = network.seed;
  const shown = {
    up: settings.showUpstream !== false,
    down: settings.showDownstream !== false,
    corr: settings.showCorrelated !== false,
  };
  const keepNode = new Map();
  network.nodes.forEach((node) => {
    if (node.id === seed) {
      keepNode.set(node.id, true);
      return;
    }
    if (settings.hideNonspecific && node.nonspecific) return;
    const families = familiesOfNode(node);
    const visible = families.size === 0 || Array.from(families).some((f) => shown[f]);
    if (visible) keepNode.set(node.id, true);
  });

  const edgeAllowed = (e) => {
    if (!keepNode.has(e.source) || !keepNode.has(e.target)) return false;
    if (e.order === 1) return shown[FAMILY_OF_CODE[e.Type]] !== false;
    if (settings.showSecondOrder === false) return false;
    const [from, to] = e.Type.split("_");
    return [codeFamily(from), codeFamily(to)].every((f) => !f || shown[f]);
  };
  let edges = network.edges.filter(edgeAllowed);

  const minimum = Number(settings.minNeighbours) || 0;
  if (minimum > 1) {
    // Dropping a node lowers its neighbours' counts: repeat until no node falls below
    for (;;) {
      const counts = neighbourCounts(edges);
      const enough = (id) => id === seed || (counts[id] || 0) >= minimum;
      const kept = edges.filter((e) => enough(e.source) && enough(e.target));
      if (kept.length === edges.length) break;
      edges = kept;
    }
  }
  if (settings.simplifiedView && seed) {
    edges = edges.filter((e) => e.source === seed || e.target === seed);
  }

  const counts = neighbourCounts(edges);
  const nodes = network.nodes
    .filter((n) => n.id === seed || (counts[n.id] || 0) > 0)
    .map((n) => ({ ...n, neighbourCount: counts[n.id] || 0 }));
  return { nodes, edges, seed, meta: network.meta };
};

/** Rows of the link table for the shown network: links of the gene first, strongest first. */
export const linkTableRows = (visible, gene) => {
  if (!visible) return [];
  const counts = Object.fromEntries(visible.nodes.map((n) => [n.id, n.neighbourCount || 0]));
  return [...visible.edges]
    .sort((a, b) => (a.order || 2) - (b.order || 2) || Math.abs(b.value) - Math.abs(a.value))
    .map((e) => ({
      Link: linkLabel(e, gene),
      Evidence: e.Type2 === "Corr" ? "Correlation (r)" : "Expression (z)",
      From: e.source,
      To: e.target,
      Value: Number(e.value.toFixed(3)),
      "From neighbours": counts[e.source] || 0,
      "To neighbours": counts[e.target] || 0,
    }));
};
