/**
 * @jest-environment node
 */
import {
  axisPrefixFor,
  categoryColor,
  categoryColors,
  computedResultIndex,
  datasetDisplayName,
  findLabelIndices,
  matchesLabel,
  parseLabelTerms,
  resultSourceText,
  unclusteredColor,
  windowAround,
} from "./dr-helpers";
import { PALETTES } from "../../utils/palette";

describe("label matching", () => {
  test("a symbol matches its guide variants, a guide only itself", () => {
    const terms = parseLabelTerms("hic2, ATF4_2");
    expect(matchesLabel("HIC2", terms)).toBe(true);
    expect(matchesLabel("HIC2_2", terms)).toBe(true);
    expect(matchesLabel("hic2_3", terms)).toBe(true);
    expect(matchesLabel("ATF4", terms)).toBe(false);
    expect(matchesLabel("ATF4_2", terms)).toBe(true);
    expect(matchesLabel("HIC1", terms)).toBe(false);
    expect(matchesLabel(null, terms)).toBe(false);
  });

  test("search finds every match", () => {
    expect(findLabelIndices(["HIC2", "MYC", "HIC2_2", "HIC22"], "hic2")).toEqual([0, 2]);
    expect(findLabelIndices(["A"], "  ")).toEqual([]);
  });

  test("zoom window covers all matches", () => {
    expect(windowAround([0, 10, 4, 6], [2, 3])).toEqual([2, 8]);
    expect(windowAround([1, 1], [0])).toBeNull();
    expect(windowAround(undefined, [0])).toBeNull();
  });
});

describe("colours", () => {
  test("category colours leave out the palette grey", () => {
    for (const p of Object.values(PALETTES)) {
      const colors = categoryColors(p);
      expect(colors.length).toBe(p.series.length - 1);
      expect(colors).not.toContain(unclusteredColor(p));
      expect(categoryColor(p, colors.length)).toBe(colors[0]);
      expect(categoryColor(p, 12)).toBe(colors[12 % colors.length]);
    }
  });
});

describe("result description", () => {
  const datasets = [{ id: "K562gwps", name: "K562 genome-wide" }];

  test("dataset names", () => {
    expect(datasetDisplayName("K562gwps", datasets)).toBe("K562 genome-wide");
    expect(datasetDisplayName("Other", datasets)).toBe("Other");
  });

  test("source line", () => {
    expect(resultSourceText({ dataset: "K562gwps", dataType: "pert" }, datasets)).toBe(
      "Computed on K562 genome-wide (perturbations)"
    );
    expect(resultSourceText({ cell_lines: ["K562gwps", "X"] }, datasets)).toBe("Map of K562 genome-wide, X");
    expect(resultSourceText(null, datasets)).toBe("");
  });

  test("axis prefix of precomputed maps comes from their method", () => {
    expect(axisPrefixFor({ method: "PCA+MDE" }, "precomputed")).toBe("MDE");
    expect(axisPrefixFor({ method: "tSNE" }, "precomputed")).toBe("t-SNE");
    expect(axisPrefixFor({ method: "UMAP" }, "pca")).toBe("UMAP");
    expect(axisPrefixFor({}, "pca")).toBe("PC");
    expect(axisPrefixFor({}, "precomputed")).toBe("Component");
  });
});

test("the computed result is selected by its file name", () => {
  const listing = [{ filename: "new.json.gz" }, { filename: "reused.json.gz" }];
  expect(computedResultIndex(listing, "reused.json.gz")).toBe(1);
  expect(computedResultIndex(listing, "missing.json.gz")).toBe(0);
  expect(computedResultIndex(listing, undefined)).toBe(0);
  expect(computedResultIndex([], "x")).toBe(0);
});
