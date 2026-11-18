/** @jest-environment node */
import {
  bestSet,
  drugGuard,
  librarySummary,
  enrichmentRows,
  exportRows,
  filterAndSort,
  limitNotice,
  listGenes,
  listOptions,
  negLog10,
  openInEnrichr,
} from "./enrichment-utils";
import { enrichClusters } from "./heatmap-clusters";
import { fetchLocalEnrichmentBatch } from "../../store/api/enrichment";

jest.mock("../../store/api/enrichment", () => ({
  fetchLocalEnrichment: jest.fn(),
  fetchLocalEnrichmentBatch: jest.fn(),
}));

// An answer of POST /api/v1/enrichment (shape of API/utils/enrichment.py)
const RESULT = {
  genes: 6,
  backgroundSource: "request",
  libraries: {
    hallmark: {
      name: "MSigDB Hallmark 2020",
      tested: 40,
      queryGenes: 6,
      background: 60,
      sets: [{ set: "mTORC1 Signaling", overlap: 3, setSize: 10, p: 1e-4, q: 2e-3, fold: 3.2, genes: ["ASNS", "DDIT4", "PSAT1"] }],
    },
    reactome: {
      name: "Reactome 2022",
      tested: 300,
      queryGenes: 6,
      background: 60,
      sets: [
        { set: "Peptide Chain Elongation R-HSA-156902", overlap: 4, setSize: 12, p: 1e-7, q: 0, fold: 8.1, genes: ["RPL3", "RPL4", "RPS3", "RPS5"] },
        { set: "Translation R-HSA-72766", overlap: 2, setSize: 30, p: 0.001, q: 0.04, fold: 1.5, genes: ["RPL3", "RPL4"] },
      ],
    },
    corum: { name: "CORUM protein complexes", tested: 12, queryGenes: 2, background: 60, sets: [] },
  },
};

describe("gene lists", () => {
  test("symbols are cleaned: guide suffix, controls, case, duplicates", () => {
    expect(listGenes("rpl3_2, RPL3;RPL4\nnon-targeting_1  PSMA1")).toEqual(["RPL3", "RPL4", "PSMA1"]);
    expect(listGenes(["A", " b ", "", null, "A"])).toEqual(["A", "B"]);
  });

  test("only lists of 3 or more genes are offered; the others are explained", () => {
    const options = listOptions({ Up: "A,B,C,D", Down: ["X", "Y"], Empty: "" });
    expect(options.lists).toEqual([{ id: "Up", label: "Up (4)", genes: ["A", "B", "C", "D"] }]);
    expect(options.skipped).toEqual([{ name: "Down", count: 2 }]);
    expect(limitNotice(options)).toBe("");
    expect(limitNotice(listOptions({ Down: ["X", "Y"] }))).toMatch(/"Down" has 2 genes/);
    expect(limitNotice(listOptions({ a: "X", b: "Y" }))).toMatch(/None of the 2 gene lists/);
    // the initial state of some pages is an empty array
    expect(listOptions([])).toEqual({ lists: [], skipped: [] });
  });
});

describe("result rows", () => {
  test("one row per set, most significant first, with short names and library labels", () => {
    const rows = enrichmentRows(RESULT);
    expect(rows.map((row) => [row.name, row.library])).toEqual([
      ["Peptide Chain Elongation", "Reactome"],
      ["mTORC1 Signaling", "Hallmark"],
      ["Translation", "Reactome"],
    ]);
    expect(rows[0].libraryName).toBe("Reactome 2022");
    expect(enrichmentRows(RESULT, ["hallmark"]).map((row) => row.name)).toEqual(["mTORC1 Signaling"]);
    expect(enrichmentRows(null)).toEqual([]);
    expect(bestSet(RESULT).name).toBe("Peptide Chain Elongation");
    expect(bestSet(RESULT, ["corum"])).toBeNull();
  });

  test("filter by name, library or gene, and sort", () => {
    const rows = enrichmentRows(RESULT);
    expect(filterAndSort(rows, { filter: "psat" }).map((row) => row.name)).toEqual(["mTORC1 Signaling"]);
    expect(filterAndSort(rows, { filter: "reactome" })).toHaveLength(2);
    expect(filterAndSort(rows, { sort: "fold" }).map((row) => row.fold)).toEqual([8.1, 3.2, 1.5]);
    expect(filterAndSort(rows, { sort: "name" })[0].name).toBe("mTORC1 Signaling");
    // sorting does not reorder the input
    expect(rows[0].name).toBe("Peptide Chain Elongation");
  });

  test("exported rows keep the full names and join the genes", () => {
    expect(exportRows(enrichmentRows(RESULT))[0]).toEqual({
      library: "Reactome 2022",
      set: "Peptide Chain Elongation R-HSA-156902",
      overlap: 4,
      setSize: 12,
      fold: 8.1,
      p: 1e-7,
      q: 0,
      genes: "RPL3;RPL4;RPS3;RPS5",
    });
  });

  test("-log10 q stays finite at q = 0", () => {
    expect(negLog10(0.01)).toBeCloseTo(2);
    expect(negLog10(0)).toBe(300);
    expect(Number.isNaN(negLog10("x"))).toBe(true);
  });
});

describe("Open in Enrichr", () => {
  // the node environment of these tests has no FormData
  beforeAll(() => {
    if (typeof global.FormData === "undefined") {
      global.FormData = class {
        constructor() {
          this.fields = new Map();
        }
        append(key, value) {
          this.fields.set(key, value);
        }
        get(key) {
          return this.fields.get(key);
        }
      };
    }
  });

  test("posts the list to addList on demand and points the new tab at the result", async () => {
    const tab = { location: { href: "about:blank" }, close: jest.fn() };
    const openImpl = jest.fn(() => tab);
    const fetchImpl = jest.fn(async () => ({ ok: true, json: async () => ({ userListId: 1, shortId: "abc" }) }));
    const url = await openInEnrichr(["A", "B", "C"], "GeneSetR: Up", { fetchImpl, openImpl });
    expect(url).toBe("https://maayanlab.cloud/Enrichr/enrich?dataset=abc");
    expect(tab.location.href).toBe(url);
    expect(openImpl).toHaveBeenCalledTimes(1);
    const [address, init] = fetchImpl.mock.calls[0];
    expect(address).toBe("https://maayanlab.cloud/Enrichr/addList");
    expect(init.body.get("list")).toBe("A\nB\nC");
  });

  test("a failure closes the empty tab", async () => {
    const tab = { location: { href: "about:blank" }, close: jest.fn() };
    const fetchImpl = jest.fn(async () => ({ ok: false, status: 429 }));
    await expect(openInEnrichr(["A", "B", "C"], "x", { fetchImpl, openImpl: () => tab })).rejects.toThrow("429");
    expect(tab.close).toHaveBeenCalled();
  });
});

describe("heat map clusters", () => {
  test("all clusters in one request, best set of each", async () => {
    fetchLocalEnrichmentBatch.mockResolvedValueOnce({ results: { "Row 1": RESULT }, skipped: { "Row 2": 2 } });
    const best = await enrichClusters({ "Row 1": ["RPL3", "RPL4", "RPS3"], "Row 2": ["A", "B"] }, { background: ["RPL3"] });
    expect(fetchLocalEnrichmentBatch.mock.calls[0][0]).toMatchObject({ topN: 1, maxQ: 1, background: ["RPL3"] });
    expect(best).toEqual({
      "Row 1": { term: "Peptide Chain Elongation", library: "Reactome", adjP: 0, overlap: 4 },
      "Row 2": null,
    });
  });
});

describe("drugGuard", () => {
  const drugs = new Set(["BORTEZOMIB", "DASATINIB", "TRAMETINIB"]);
  const isDrug = (label) => drugs.has(String(label).toUpperCase());

  test("lists of a drug dataset's perturbations are drugs, whatever the tables say", () => {
    expect(drugGuard({ up: "BORTEZOMIB,X" }, { listKind: "perturbations", datasetIsDrug: true, readiness: "loading" }).mode).toBe(
      "drugs"
    );
  });

  test("nothing is enriched while the label tables load or after they failed", () => {
    const options = { datasetIsDrug: true, drugContext: true, isDrug };
    expect(drugGuard({ up: "A,B,C" }, { ...options, readiness: "loading" })).toEqual({ mode: "loading", genesets: {}, removed: 0 });
    expect(drugGuard({ up: "A,B,C" }, { ...options, readiness: "failed" }).mode).toBe("failed");
  });

  test("mixed lists keep their genes only; drug-only lists are refused", () => {
    const options = { drugContext: true, readiness: "ready", isDrug };
    const mixed = drugGuard({ up: "TP53, MYC, KRAS, BORTEZOMIB", down: ["DASATINIB", "TRAMETINIB"] }, options);
    expect(mixed).toEqual({ mode: "genes", genesets: { up: ["TP53", "MYC", "KRAS"] }, removed: 3 });
    expect(drugGuard({ up: "BORTEZOMIB,DASATINIB,TP53" }, options).mode).toBe("drugs");
  });

  test("gene lists and lists without a drug context pass unchanged", () => {
    const sets = { up: "BORTEZOMIB,TP53,MYC" };
    expect(drugGuard(sets, { listKind: "genes", datasetIsDrug: true, readiness: "failed" }).genesets).toBe(sets);
    expect(drugGuard(sets, { drugContext: false }).genesets).toBe(sets);
  });
});

test("librarySummary gives each library its own universe", () => {
  const result = {
    libraries: {
      hallmark: { name: "MSigDB Hallmark 2020", queryGenes: 40, background: 4000, tested: 50 },
      corum: { name: "CORUM", queryGenes: 12, background: 3000, tested: 900 },
    },
  };
  expect(librarySummary(result, ["corum"])).toEqual([{ id: "corum", label: "CORUM", queryGenes: 12, background: 3000, tested: 900 }]);
  expect(librarySummary(result).map((e) => e.background)).toEqual([4000, 3000]);
});
