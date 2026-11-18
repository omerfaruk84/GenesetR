/**
 * @jest-environment node
 */
import { edgeStrength, filterNetwork, nodeOpacity } from "./buildNetwork";
import { changedRequestSettings, pathfinderDatasets } from "../../store/settings/pathfinder-settings";

const graph = {
  nodes: [
    { id: "A", direction: "down", nonspecific: true },
    { id: "B", direction: "down" },
    { id: "X", direction: "none", nonspecific: true },
    { id: "C", direction: "up" },
  ],
  edges: [
    { id: "A+B", type: "Exp", source: "A", target: "B", value: -5 },
    { id: "A+X", type: "Exp", source: "A", target: "X", value: -4 },
    { id: "X+C", type: "Exp", source: "X", target: "C", value: 3.5 },
    { id: "B+int+C", type: "Int", source: "B", target: "C" },
    { id: "A+cor+B", type: "Cor", source: "A", target: "B", value: 0.9 },
  ],
};

describe("filterNetwork", () => {
  test("the cutoff applies to expression links only", () => {
    const { edges } = filterNetwork(graph, { cutoff: 4.5, BioGridData: true });
    expect(edges.map((e) => e.id)).toEqual(["A+B", "B+int+C"]);
  });

  test("BioGRID links follow their switch; correlation links are ignored", () => {
    const { edges } = filterNetwork(graph, { cutoff: 3, BioGridData: "False" });
    expect(edges.map((e) => e.id)).toEqual(["A+B", "A+X", "X+C"]);
  });

  test("hiding nonspecific genes never hides submitted genes", () => {
    const { nodes, edges, hiddenNonspecific } = filterNetwork(graph, { cutoff: 3, hideNonspecific: true, BioGridData: false });
    expect(nodes.map((n) => n.id)).toEqual(["A", "B", "C"]);
    expect(edges.map((e) => e.id)).toEqual(["A+B"]);
    expect(hiddenNonspecific).toBe(1);
  });

  test("intermediates without links are hidden, submitted genes stay", () => {
    const { nodes } = filterNetwork(graph, { cutoff: 4.5, BioGridData: false });
    expect(nodes.map((n) => n.id)).toEqual(["A", "B", "C"]);
  });
});

test("line width and opacity are bounded", () => {
  expect(edgeStrength(3)).toEqual({ width: 1.5 + 1.2, opacity: 0.35 });
  expect(edgeStrength(-80)).toEqual({ width: 5.5, opacity: 1 });
  expect(nodeOpacity(undefined)).toBe(0.6);
  expect(nodeOpacity(-40)).toBe(1);
});

describe("stale results", () => {
  const core = { cellLine: { id: "K562gwps" } };
  const settings = { cutoff: 3, depth: 1, BioGridData: true, selectedDatasets: [], combinationStrategy: "intersection" };
  const params = { cutoff: 3, depth: 1, datasets: ["K562gwps"], combinationStrategy: "intersection", BioGridData: true };

  test("no change, no notice", () => {
    expect(pathfinderDatasets(core, settings)).toEqual(["K562gwps"]);
    expect(changedRequestSettings(params, core, settings)).toEqual([]);
    expect(changedRequestSettings(undefined, core, settings)).toEqual([]);
  });

  test("changed request settings are named", () => {
    expect(changedRequestSettings(params, core, { ...settings, cutoff: 2.5, depth: 2 })).toEqual(["z cutoff", "depth"]);
    expect(changedRequestSettings(params, core, { ...settings, selectedDatasets: ["K562gwps", "HEK293gwps"] })).toEqual(["datasets"]);
    expect(changedRequestSettings(params, { cellLine: { id: "HEK293gwps" } }, settings)).toEqual(["datasets"]);
    expect(changedRequestSettings(params, core, { ...settings, BioGridData: "False" })).toEqual(["BioGRID"]);
  });
});

describe("limitNodes", () => {
  const { limitNodes } = require("./buildNetwork");
  const nodes = [
    { id: "S1", direction: "down", neighbours: 0 },
    { id: "S2", direction: "up", neighbours: 1 },
    { id: "H1", direction: "none", neighbours: 9 },
    { id: "H2", direction: "none", neighbours: 5 },
    { id: "H3", direction: "none", neighbours: 2 },
  ];
  it("keeps every submitted gene and fills up with the best-linked others", () => {
    expect(limitNodes(nodes, 3).map((n) => n.id)).toEqual(["S1", "S2", "H1"]);
  });
  it("never drops submitted genes, even beyond the limit", () => {
    expect(limitNodes(nodes, 1).map((n) => n.id)).toEqual(["S1", "S2"]);
  });
  it("leaves small networks alone", () => {
    expect(limitNodes(nodes, 10)).toBe(nodes);
  });
});
