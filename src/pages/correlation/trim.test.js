/**
 * @jest-environment node
 */
import { failedDatasets, resultNotes, significantLabels } from "./trim";

const heatmap = {
  data: {
    feature_names: ["ATF4", "ATF4_2", "DDIT3", "XBP1"],
    nodes: {
      0: { count: 1, objects: ["ATF4"], features: [1, 1, 0.05, 0.0] },
      1: { count: 1, objects: ["ATF4_2"], features: [1, 1, 0.02, null] },
      2: { count: 1, objects: ["DDIT3"], features: [0.05, 0.02, 1, 0.3] },
      3: { count: 1, objects: ["XBP1"], features: [0.0, null, 0.3, 1] },
      4: { count: 2, left_child: 0, right_child: 1 },
    },
  },
};

test("only the diagonal is skipped: r = 1 between two guides counts", () => {
  expect(significantLabels(heatmap, 0.2).sort()).toEqual(["ATF4", "ATF4_2", "DDIT3", "XBP1"]);
  expect(significantLabels(heatmap, 0.5).sort()).toEqual(["ATF4", "ATF4_2"]);
  expect(significantLabels(null, 0.5)).toBeNull();
});

test("errors and notes of a result", () => {
  expect(failedDatasets({ errors: { K562: "no genes" } })).toEqual([{ dataset: "K562", reason: "no genes" }]);
  expect(failedDatasets({})).toEqual([]);
  expect(resultNotes({ notes: ["a"], combined_data: { notes: ["a", "b"] } })).toEqual(["a", "b"]);
});
