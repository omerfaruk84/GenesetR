/**
 * @jest-environment node
 */
import { normalizeListText, normalizeSignatureText, pickRandom, replaceEntries, toModeText } from "./text";
import { classifyGenes, splitEntries } from "./helper";

jest.mock("../../store/api", () => ({ fetchHugoGenes: jest.fn(), updateGeneLists: jest.fn() }));
jest.mock("../../store/safeIdb", () => ({ get: jest.fn() }));
jest.mock("../../store/api/config", () => ({ SERVER_ADDRESS: "" }));

describe("list text", () => {
  test("keeps hyphenated symbols and splits on the other separators", () => {
    expect(normalizeListText("tp53, hla-a; mt-co1\tNKX2-1\r\nKRAS", { dedupe: true })).toBe(
      "TP53\nHLA-A\nMT-CO1\nNKX2-1\nKRAS"
    );
  });

  test("a signature keeps the minus sign next to white space", () => {
    expect(normalizeSignatureText("atf4 ddit3 - myc")).toBe("ATF4+DDIT3-MYC");
  });

  test("a saved signature loaded into a list box becomes one gene per line", () => {
    expect(toModeText("ATF4+DDIT3-TUBB", false)).toBe("ATF4\nDDIT3\nTUBB");
    expect(toModeText("ATF4\nDDIT3", true)).toBe("ATF4+DDIT3");
  });
});

describe("replaceEntries", () => {
  test("removing a name leaves hyphenated symbols that contain it alone", () => {
    expect(replaceEntries("HLA\nHLA-A\nTP53", "HLA", "")).toBe("HLA-A\nTP53");
  });

  test("pairwise replacement does not add a duplicate", () => {
    expect(replaceEntries("P53\nTP53\nKRAS", ["P53"], ["TP53"])).toBe("TP53\nKRAS");
  });

  test("a list of names can be removed at once", () => {
    expect(replaceEntries("A1\nB2\nC3", ["A1", "C3"], "")).toBe("B2");
  });

  test("signature: genes keep their sign, removed genes take their operator along", () => {
    expect(replaceEntries("X-A+B", "A", "", { isGeneSignature: true })).toBe("X+B");
    expect(replaceEntries("A+B-C", "A", "", { isGeneSignature: true })).toBe("B-C");
    expect(replaceEntries("A+B-P53", ["P53"], ["TP53"], { isGeneSignature: true })).toBe("A+B-TP53");
  });
});

describe("pickRandom", () => {
  test("never repeats an item and can pick the last one", () => {
    const picked = pickRandom(["A", "B", "C"], 3, () => 0.999);
    expect(new Set(picked).size).toBe(3);
    expect(pickRandom(["A", "B", "C"], 10)).toHaveLength(3);
  });
});

describe("classifyGenes", () => {
  const known = new Set(["TP53", "SEPT9", "KRAS"]);
  const hugo = new Set(["TP53", "SEPTIN9", "KRAS", "BRCA1", "C1ORF109"]);

  test("splits entries of a list and of a signature", () => {
    expect(splitEntries("tp53\n\n kras \n", false)).toEqual(["TP53", "KRAS"]);
    expect(splitEntries("A+B-C", true)).toEqual(["A", "B", "C"]);
  });

  test("a gene the dataset holds under an older symbol is accepted", () => {
    const info = new Map([["SEPTIN9", { symbol: "SEPTIN9", names: ["SEPTIN9", "SEPT9"] }]]);
    expect(classifyGenes({ genes: ["TP53", "SEPTIN9"], known, hugo, info })).toEqual([]);
  });

  test("an alias of a gene in the dataset is offered as a replacement", () => {
    const info = new Map([["P53", { symbol: "TP53", names: ["TP53"] }]]);
    expect(classifyGenes({ genes: ["P53"], known, hugo, info })).toEqual([
      { type: "SingleAlias", alias: "TP53", genes: [{ hugoGeneSymbol: "P53" }] },
    ]);
  });

  test("approved genes outside the dataset are reported as not perturbed / not measured", () => {
    const info = new Map([["BRCA1", { symbol: "BRCA1", names: ["BRCA1"] }]]);
    expect(classifyGenes({ genes: ["BRCA1", "C1ORF109"], known, hugo, info })).toEqual([
      { type: "Not among targets", alias: [], genes: [{ hugoGeneSymbol: ["BRCA1", "C1ORF109"] }] },
    ]);
    expect(classifyGenes({ genes: ["BRCA1"], known, hugo, info, isPerturbationList: false })[0].type).toBe(
      "Not among detected"
    );
  });

  test("unknown names are invalid, names the server could not check are not", () => {
    const result = classifyGenes({ genes: ["NOPE", "LATER"], known, hugo, failed: new Set(["LATER"]) });
    expect(result).toEqual([
      { type: "SingleNotExists", alias: [], genes: "NOPE" },
      { type: "Unchecked", alias: [], genes: [{ hugoGeneSymbol: ["LATER"] }] },
    ]);
  });
});
