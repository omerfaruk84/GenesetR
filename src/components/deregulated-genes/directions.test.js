/**
 * @jest-environment node
 */
import { directionGroupName, directionTone, rowDirection } from "./directions";

describe("deregulated-genes directions", () => {
  test("mixed rows are neither up nor down", () => {
    const mixed = { direction: "Mixed Downstream Effect" };
    expect(rowDirection(mixed)).toBe("mixed");
    expect(directionTone(mixed)).toBeNull();
    expect(directionGroupName(mixed, "downstream")).toBeNull();
    expect(directionGroupName({ direction: "Mixed Upstream Effect" }, "upstream")).toBeNull();
  });

  test("exact labels and direction keys", () => {
    expect(directionGroupName({ direction: "Downstream Up-regulated" }, "downstream")).toBe("Downstream Positive");
    expect(directionGroupName({ direction: "Downstream Down-regulated" }, "downstream")).toBe("Downstream Negative");
    expect(directionGroupName({ direction: "Upstream Positive Regulator" }, "downstream")).toBe("Upstream Positive");
    expect(directionGroupName({ direction: "Upstream Negative Regulator" }, "upstream")).toBe("Upstream Negative");
    // the key wins over the label
    expect(directionGroupName({ direction: "Downstream Up-regulated", directionKey: "mixed" }, "downstream")).toBeNull();
    expect(directionGroupName({ direction: "N/A", directionKey: "down" }, "upstream")).toBe("Upstream Negative");
    expect(directionTone({ directionKey: "up" })).toBe("up");
    expect(rowDirection({ direction: "something downstream" })).toBeNull();
  });
});
