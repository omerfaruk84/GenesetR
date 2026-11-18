/**
 * @jest-environment node
 */
import { linkLabel, linkTableRows, neighbourCounts, nodeRole, parseNetwork, visibleNetwork } from "./network";

const RESULT = {
  nodes: [
    { id: "ATF4", seed: true, kd: -3 },
    { id: "UP1", category: 0, groups: ["upstream_lowers"], nonspecific: true },
    { id: "UP2", category: 1, groups: ["upstream_raises"] },
    { id: "DN1", category: 2, groups: ["downstream_lowered"] },
    { id: "DN2", category: 3, groups: ["downstream_raised", "correlated"] },
    { id: "CO1", category: 4, groups: ["correlated"] },
  ],
  edges: [
    { From: "UP1", To: "ATF4", value: -3, Type: "UPR", Type2: "Exp", order: 1 },
    { From: "UP2", To: "ATF4", value: 2.5, Type: "UNR", Type2: "Exp", order: 1 },
    { From: "ATF4", To: "DN1", value: -4, Type: "DPR", Type2: "Exp", order: 1 },
    { From: "ATF4", To: "DN2", value: 2, Type: "DNR", Type2: "Exp", order: 1 },
    { From: "ATF4", To: "CO1", value: 0.3, Type: "DPC", Type2: "Corr", order: 1 },
    { From: "UP1", To: "DN1", value: -2, Type: "UPR_DPR", Type2: "Exp", order: 2 },
    { From: "UP1", To: "DN1", value: -2.5, Type: "UPR_DPR", Type2: "Exp", order: 2 }, // duplicate: strongest kept
    { From: "UP2", To: "DN1", value: 2, Type: "UNR_DPR", Type2: "Exp", order: 2 },
    { From: "UP1", To: "UP2", value: -0.2, Type: "UPR_UNR", Type2: "Corr", order: 2 },
    { From: "DN1", To: "DN1", value: -1, Type: "DPR_DPR", Type2: "Exp", order: 2 }, // self-link: dropped
  ],
  meta: { gene: "ATF4", experiments: ["K562gwps"] },
};

const network = parseNetwork(JSON.stringify(RESULT));

test("parses the result, drops self-links and keeps the strongest duplicate", () => {
  expect(network.seed).toBe("ATF4");
  expect(network.edges.some((e) => e.source === e.target)).toBe(false);
  const upToDown = network.edges.filter((e) => e.source === "UP1" && e.target === "DN1");
  expect(upToDown).toHaveLength(1);
  expect(upToDown[0].value).toBe(-2.5);
  expect(parseNetwork({ task_result: JSON.stringify(RESULT) }).edges).toHaveLength(network.edges.length);
  expect(parseNetwork("not json")).toBeNull();
});

test("plain labels, also for second-order links", () => {
  expect(linkLabel({ Type: "UPR" }, "ATF4")).toBe("Upstream: lowers ATF4");
  expect(linkLabel({ Type: "DNR" }, "ATF4")).toBe("Downstream: raised by ATF4");
  expect(linkLabel({ Type: "UPR_DPR", Type2: "Exp" }, "ATF4")).toBe(
    "Among neighbours: upstream (lowers) → downstream (lowered)"
  );
  expect(linkLabel({ Type: "UPR_UNR", Type2: "Corr", value: -0.2 })).toBe("Among neighbours: opposite profiles");
  expect(nodeRole({ id: "X", category: 1 }, "ATF4")).toBe("Upstream: its perturbation raises ATF4");
});

test("turning off upstream hides its nodes and their links among neighbours", () => {
  const all = visibleNetwork(network, {});
  expect(all.edges).toHaveLength(network.edges.length);
  const noUp = visibleNetwork(network, { showUpstream: false });
  const ids = noUp.nodes.map((n) => n.id);
  expect(ids).not.toContain("UP1");
  expect(ids).not.toContain("UP2");
  expect(noUp.edges.some((e) => e.Type.startsWith("U") || e.Type.includes("_U"))).toBe(false);
  // DN2 is downstream and correlated: hiding correlations keeps it
  const noCorr = visibleNetwork(network, { showCorrelated: false });
  expect(noCorr.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(["DN2"]));
  expect(noCorr.nodes.map((n) => n.id)).not.toContain("CO1");
  // links among neighbours off: only first-order links stay
  expect(visibleNetwork(network, { showSecondOrder: false }).edges.every((e) => e.order === 1)).toBe(true);
});

test("neighbour counts are distinct neighbours among shown nodes", () => {
  const counts = neighbourCounts(network.edges);
  expect(counts.UP1).toBe(3); // ATF4, DN1 (two links, one neighbour), UP2
  const hidden = visibleNetwork(network, { hideNonspecific: true });
  expect(hidden.nodes.map((n) => n.id)).not.toContain("UP1");
  expect(hidden.nodes.find((n) => n.id === "DN1").neighbourCount).toBe(2); // ATF4, UP2
  const rows = linkTableRows(hidden, "ATF4");
  expect(rows.every((row) => row.From !== "UP1" && row.To !== "UP1")).toBe(true);
});

test("minimum neighbours and simplified view never hide the gene of interest", () => {
  const strict = visibleNetwork(network, { minNeighbours: 3 });
  expect(strict.nodes.map((n) => n.id)).toContain("ATF4");
  expect(strict.nodes.map((n) => n.id)).not.toContain("CO1");
  const simple = visibleNetwork(network, { simplifiedView: true });
  expect(simple.edges.every((e) => e.source === "ATF4" || e.target === "ATF4")).toBe(true);
  const seedOnlyNonspecific = parseNetwork({ ...RESULT, nodes: RESULT.nodes.map((n) => ({ ...n, nonspecific: true })) });
  expect(visibleNetwork(seedOnlyNonspecific, { hideNonspecific: true }).nodes.map((n) => n.id)).toEqual(["ATF4"]);
});

test("minimum neighbours is applied until every remaining node has enough", () => {
  // A chain S - A - B - C - D: D has one neighbour; once it is gone C has one,
  // then B, then A. A single pass would have kept A, B and C.
  const link = (From, To) => ({ From, To, value: 1, Type: "DPR_DPR", Type2: "Exp", order: 2 });
  const chain = parseNetwork({
    nodes: [{ id: "S", seed: true }, { id: "A" }, { id: "B" }, { id: "C" }, { id: "D" }],
    edges: [{ ...link("S", "A"), Type: "DPR", order: 1 }, link("A", "B"), link("B", "C"), link("C", "D")],
  });
  expect(visibleNetwork(chain, { minNeighbours: 2 }).nodes.map((n) => n.id)).toEqual(["S"]);
  // with a triangle S - A - B nothing more falls once C and D are gone
  const triangle = parseNetwork({
    nodes: chain.nodes,
    edges: [...chain.edges, { source: "S", target: "B", value: 1, Type: "DPR", Type2: "Exp", order: 1 }],
  });
  expect(visibleNetwork(triangle, { minNeighbours: 2 }).nodes.map((n) => n.id).sort()).toEqual(["A", "B", "S"]);
});
