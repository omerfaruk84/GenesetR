/**
 * @jest-environment node
 */
import { guideBase, joinKey, mergeLabelValues, scaleFactorOf, scaledAverage } from "./datasetJoin";
import { standardise, trimmedMeanSd, trimmedNormalSd } from "./robustStats";

describe("datasetJoin", () => {
  test("guide suffixes and case are ignored, renamed labels use the current symbol", () => {
    expect(guideBase("ATF4_2")).toBe("ATF4");
    expect(joinKey("atf4")).toBe("ATF4");
    expect(joinKey("C7orf26_2", { C7orf26_2: "INTS15" })).toBe("INTS15");
    expect(joinKey("C7orf26", { C7ORF26: "INTS15" })).toBe("INTS15");
    expect(joinKey("ABC-0.5UM")).toBe("ABC-0.5UM");
  });

  test("labels of one gene merge, guides are averaged", () => {
    const { values, labels } = mergeLabelValues(
      [["ATF4", 1], ["ATF4_2", 3], ["C7orf26", 2], ["X", null]],
      { C7orf26: "INTS15" }
    );
    expect(values).toEqual({ ATF4: 2, INTS15: 2, X: null });
    expect(labels.ATF4).toEqual(["ATF4", "ATF4_2"]);
  });

  test("averages divide by each dataset's z scale", () => {
    expect(scaleFactorOf(undefined)).toBe(1);
    expect(scaleFactorOf(-2)).toBe(1);
    expect(scaledAverage({ A: 2, Wide: 8 }, { A: 1, Wide: 4 })).toBeCloseTo(2);
    expect(scaledAverage({ A: 2, B: undefined }, null)).toBeCloseTo(2);
    expect(scaledAverage({}, null)).toBeNull();
  });
});

describe("robustStats", () => {
  test("20 % trimmed: extremes do not move the centre or the spread", () => {
    const base = Array.from({ length: 100 }, (_, i) => (i - 49.5) / 10);
    const withOutliers = [...base.slice(0, 95), 1000, 1000, 1000, 1000, 1000];
    const plain = trimmedMeanSd(base, 0.2);
    const robust = trimmedMeanSd(withOutliers, 0.2);
    expect(Math.abs(robust.mean - plain.mean)).toBeLessThan(0.6);
    expect(robust.std).toBeLessThan(plain.std * 1.5);
  });

  test("the spread estimates the SD of normal data", () => {
    expect(trimmedNormalSd(0.2)).toBeCloseTo(0.4632, 3);
    // seeded normal sample (Box-Muller), mean 3 and SD 2
    let seed = 12345;
    const uniform = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return (seed + 1) / 2147483649;
    };
    const values = Array.from({ length: 20000 }, () =>
      3 + 2 * Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform())
    );
    const { mean, std } = trimmedMeanSd(values, 0.2);
    expect(mean).toBeCloseTo(3, 1);
    expect(Math.abs(std - 2)).toBeLessThan(0.1);
  });

  test("empty and degenerate input", () => {
    expect(trimmedMeanSd([], 0.2)).toEqual({ mean: 0, std: 1 });
    expect(trimmedMeanSd([NaN, undefined], 0.2)).toEqual({ mean: 0, std: 1 });
    expect(trimmedMeanSd([5], 0.2)).toEqual({ mean: 5, std: 1 });
    expect(trimmedMeanSd([2, 2, 2, 2], 0.2)).toEqual({ mean: 2, std: 1 });
    expect(standardise([1, NaN, 3])[1]).toBeNaN();
  });
});
