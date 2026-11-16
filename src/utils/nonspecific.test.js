/**
 * @jest-environment node
 */
import { isBroad, labelSymbol, mergeNonspecific } from "./nonspecific";

jest.mock("axios", () => ({ get: jest.fn() }));

describe("nonspecific", () => {
  test("labels are matched by their symbol, any case, guide suffix ignored", () => {
    const { perturbations } = mergeNonspecific([{ perturbations: ["ATF4", "C7ORF26"], genes: [], available: true }]);
    expect(isBroad("ATF4", perturbations)).toBe(true);
    expect(isBroad("atf4_2", perturbations)).toBe(true);
    expect(isBroad("C7orf26", perturbations)).toBe(true);
    expect(isBroad("DDIT3", perturbations)).toBe(false);
    expect(labelSymbol(" xbp1_1 ")).toBe("XBP1");
  });

  test("several datasets: a label is broad when it is broad in any of them", () => {
    const merged = mergeNonspecific([
      { perturbations: ["A"], genes: ["G1"], available: true },
      { perturbations: ["B"], genes: [], available: false },
      null,
    ]);
    expect([...merged.perturbations].sort()).toEqual(["A", "B"]);
    expect([...merged.genes]).toEqual(["G1"]);
    expect(merged.available).toBe(true);
  });

  test("nothing loaded hides nothing", () => {
    const merged = mergeNonspecific([]);
    expect(isBroad("ATF4", merged.perturbations)).toBe(false);
    expect(merged.available).toBe(false);
  });
});
