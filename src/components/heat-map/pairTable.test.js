/**
 * @jest-environment node
 */
import { multiPairRows, singlePairRows } from "./pairTable";

const matrix = {
  data: {
    feature_names: ["A", "B", "C"],
    nodes: {
      0: { count: 1, objects: ["A"], features: [1, 0.5, -0.9] },
      1: { count: 1, objects: ["B"], features: [0.5, 1, 0.01] },
      2: { count: 1, objects: ["C"], features: [-0.9, 0.01, 1] },
    },
  },
};

test("a symmetric matrix lists each pair once, strongest first", () => {
  const { rows, total, truncated } = singlePairRows(matrix, { symmetric: true });
  expect(rows.map((r) => [r["Gene 1"], r["Gene 2"]])).toEqual([["A", "C"], ["A", "B"]]);
  expect(total).toBe(2);
  expect(truncated).toBe(false);
  expect(singlePairRows(matrix).rows).toHaveLength(4); // both directions when rows and columns differ
});

test("rows are capped", () => {
  const { rows, total, truncated } = singlePairRows(matrix, { maxRows: 1 });
  expect(rows).toHaveLength(1);
  expect(Math.abs(rows[0]["Corr R"])).toBe(0.9);
  expect(total).toBe(4);
  expect(truncated).toBe(true);
});

test("multi-dataset pairs: once each, either key order, and 0 is a value", () => {
  const scores = { D1: { A_B: 0, A_C: 0.4 }, D2: { B_A: 0.6, C_A: -0.8 } };
  const { rows } = multiPairRows(scores, ["D1", "D2"]);
  expect(rows).toHaveLength(2);
  const ab = rows.find((r) => r["Gene 1"] === "A" && r["Gene 2"] === "B");
  expect(ab.D1).toBe(0);
  expect(ab.D2).toBe(0.6);
  expect(ab.Average).toBeCloseTo(0.3);
  const ac = rows.find((r) => r["Gene 2"] === "C");
  expect(ac.Max).toBe(-0.8);
});
