/**
 * Turns a Path Explorer result ({nodes, edges}) into the nodes and links that
 * are drawn, following the display settings. Pure, so it can be tested.
 *
 *  - Expression ("Exp") links below the z cutoff are dropped (the cutoff can be
 *    raised without running again); BioGRID ("Int") links are kept while
 *    BioGRID is switched on. Old correlation ("Cor") links are ignored.
 *  - "Hide nonspecific intermediates" removes flagged genes that are not in the
 *    user's lists; submitted genes are never hidden.
 *  - Genes left without links are hidden unless they were submitted.
 */
export const isSubmitted = (node) => node?.direction === "up" || node?.direction === "down";

const truthy = (value) => value === true || String(value).toLowerCase() === "true";

/** Line width and opacity of an expression link with z-score `z`. */
export const edgeStrength = (z) => {
  const size = Math.min(Math.abs(Number(z) || 0) / 10, 1);
  return { width: 1.5 + 4 * size, opacity: Math.max(0.35, size) };
};

/**
 * Opacity of a node from the knock-down of its own gene. Never below 0.55:
 * fainter nodes looked white on the light background.
 */
export const nodeOpacity = (kd) =>
  kd === null || kd === undefined ? 0.6 : Math.max(0.55, Math.min(Math.abs(Number(kd)) / 10, 1));

export const filterNetwork = (graph, settings = {}) => {
  const cutoff = Number(settings.cutoff) || 0;
  const withBiogrid = truthy(settings.BioGridData ?? true);
  const nodesIn = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const byId = new Map(nodesIn.map((node) => [node.id, node]));

  const hidden = new Set(
    settings.hideNonspecific
      ? nodesIn.filter((node) => node.nonspecific && !isSubmitted(node)).map((node) => node.id)
      : []
  );

  const edges = (Array.isArray(graph?.edges) ? graph.edges : []).filter((edge) => {
    if (edge.source === edge.target) return false;
    if (!byId.has(edge.source) || !byId.has(edge.target)) return false;
    if (hidden.has(edge.source) || hidden.has(edge.target)) return false;
    if (edge.type === "Int") return withBiogrid;
    if (edge.type !== "Exp") return false;
    return Math.abs(Number(edge.value)) >= cutoff;
  });

  const linked = new Set();
  edges.forEach((edge) => {
    linked.add(edge.source);
    linked.add(edge.target);
  });
  const nodes = nodesIn.filter(
    (node) => !hidden.has(node.id) && (linked.has(node.id) || isSubmitted(node))
  );
  return { nodes, edges, hiddenNonspecific: hidden.size };
};

/**
 * At most `maxNodes` nodes: every submitted gene, then the others with the
 * most links (`neighbours`). Submitted genes are never dropped, even when
 * they alone exceed the limit.
 */
export const limitNodes = (nodes, maxNodes) => {
  const limit = Number(maxNodes) || 1000;
  if (nodes.length <= limit) return nodes;
  const submitted = nodes.filter(isSubmitted);
  const others = nodes
    .filter((node) => !isSubmitted(node))
    .sort((a, b) => (b.neighbours || 0) - (a.neighbours || 0))
    .slice(0, Math.max(0, limit - submitted.length));
  const kept = new Set([...submitted, ...others]);
  return nodes.filter((node) => kept.has(node));
};
