/** @jest-environment node */
import {
  GENE_CACHE_TTL_MS,
  GENE_CACHE_VERSION,
  cacheStamp,
  isStampFresh,
  isUsableSet,
  metaKey,
} from "./geneListCache";

describe("gene list cache freshness", () => {
  const now = 1_700_000_000_000;

  test("a stamp written now is fresh", () => {
    expect(isStampFresh(cacheStamp(now), now)).toBe(true);
    expect(cacheStamp(now)).toEqual({ version: GENE_CACHE_VERSION, savedAt: now });
  });

  test("sets older than the time-to-live are refetched", () => {
    expect(isStampFresh(cacheStamp(now - GENE_CACHE_TTL_MS + 1), now)).toBe(true);
    expect(isStampFresh(cacheStamp(now - GENE_CACHE_TTL_MS), now)).toBe(false);
  });

  test("sets without a stamp, from another format version or from the future are stale", () => {
    expect(isStampFresh(undefined, now)).toBe(false);
    expect(isStampFresh(null, now)).toBe(false);
    expect(isStampFresh({ savedAt: now }, now)).toBe(false);
    expect(isStampFresh({ version: GENE_CACHE_VERSION - 1, savedAt: now }, now)).toBe(false);
    expect(isStampFresh({ version: GENE_CACHE_VERSION, savedAt: "x" }, now)).toBe(false);
    expect(isStampFresh(cacheStamp(now + 60_000), now)).toBe(false);
  });

  test("only non-empty sets are usable", () => {
    expect(isUsableSet(new Set(["TP53"]))).toBe(true);
    expect(isUsableSet(new Set())).toBe(false);
    expect(isUsableSet(["TP53"])).toBe(false);
    expect(isUsableSet(undefined)).toBe(false);
  });

  test("the stamp lives under its own key", () => {
    expect(metaKey("geneList_K562_perturb")).toBe("geneList_K562_perturb__meta");
  });
});
