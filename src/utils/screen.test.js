/**
 * @jest-environment node
 */
import { readScreenQuery, screenPath, signatureFormula } from "./screen";

describe("screenPath", () => {
  it("is the bare route for the default pathway input", () => {
    expect(screenPath()).toBe("/screen");
  });

  it("writes a pathway with the parameters of the atlas pathways tab", () => {
    expect(screenPath({ setLibrary: "hallmark", set: "Cholesterol Homeostasis", contexts: 3, rows: 100 })).toBe(
      "/screen?lib=hallmark&set=Cholesterol%20Homeostasis&contexts=3&rows=100"
    );
  });

  it("writes a gene list with the parameters of the integrated signature", () => {
    expect(screenPath({ input: "list", up: ["hmgcr", "LDLR", "SQLE"], down: ["TUBB"], run: true })).toBe(
      "/screen?input=list&up=HMGCR,LDLR,SQLE&down=TUBB&run=1"
    );
  });

  it("does not run a list scored one dataset at a time", () => {
    expect(screenPath({ input: "list", scope: "one", up: ["A", "B", "C"], run: true })).toBe("/screen?input=list&scope=one&up=A,B,C");
  });

  it("has no scope for a differential-expression result", () => {
    expect(screenPath({ input: "de", scope: "one" })).toBe("/screen?input=de");
  });
});

describe("readScreenQuery", () => {
  it("reads back what screenPath writes", () => {
    const pathway = readScreenQuery(screenPath({ setLibrary: "reactome", set: "X Y", contexts: 1 }).split("?")[1]);
    expect(pathway.input).toBe("pathway");
    expect(pathway.scope).toBe("all");
    expect(pathway.pathway).toMatchObject({ setLibrary: "reactome", set: "X Y", contexts: 1, rows: 25 });

    const list = readScreenQuery(screenPath({ input: "list", scope: "one", up: ["A", "B"], down: ["C"] }).split("?")[1]);
    expect(list.input).toBe("list");
    expect(list.scope).toBe("one");
    expect(list.list).toMatchObject({ up: ["A", "B"], down: ["C"], run: false });
  });

  it("falls back to the pathway input and the combined scope", () => {
    const query = readScreenQuery("?input=nonsense&scope=everything");
    expect(query.input).toBe("pathway");
    expect(query.scope).toBe("all");
    expect(readScreenQuery("?input=de&scope=one").scope).toBe("all");
  });
});

describe("signatureFormula", () => {
  it("adds up genes and subtracts down genes", () => {
    expect(signatureFormula(["A", "B"], ["C", "D"])).toBe("A+B-C-D");
    expect(signatureFormula([], ["C"])).toBe("-C");
  });

  it("keeps a gene in both lists only once, as up", () => {
    expect(signatureFormula(["A", "B"], ["B", "C"])).toBe("A+B-C");
  });
});
