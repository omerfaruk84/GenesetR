/**
 * Direction of a row of the deregulated-genes result, from the API's
 * `direction` field ("up" | "down" | "mixed") or, for older results, from the
 * exact `direction_label`. Never from substrings: "Mixed Downstream Effect"
 * contains "down" and is neither up nor down.
 */
const LABELS = {
  "Upstream Positive Regulator": { mode: "upstream", direction: "up" },
  "Upstream Negative Regulator": { mode: "upstream", direction: "down" },
  "Mixed Upstream Effect": { mode: "upstream", direction: "mixed" },
  "Downstream Up-regulated": { mode: "downstream", direction: "up" },
  "Downstream Down-regulated": { mode: "downstream", direction: "down" },
  "Mixed Downstream Effect": { mode: "downstream", direction: "mixed" },
};

const DIRECTIONS = new Set(["up", "down", "mixed"]);

/** "up" | "down" | "mixed" | null for a row { directionKey?, direction? (label) }. */
export const rowDirection = (row) => {
  const key = String(row?.directionKey || "").toLowerCase();
  if (DIRECTIONS.has(key)) return key;
  return LABELS[String(row?.direction || "").trim()]?.direction || null;
};

/** "up" | "down" | null: the colour of a direction label or key (mixed has none). */
export const directionTone = (row) => {
  const direction = rowDirection(row);
  return direction === "up" || direction === "down" ? direction : null;
};

/**
 * Names of the enrichment lists by direction; mixed rows go to no list.
 * `mode` is the result's direction_mode ("upstream" | "downstream").
 */
export const directionGroupName = (row, mode) => {
  const direction = rowDirection(row);
  const upstream = (LABELS[String(row?.direction || "").trim()]?.mode || mode) === "upstream";
  if (direction === "up") return upstream ? "Upstream Positive" : "Downstream Positive";
  if (direction === "down") return upstream ? "Upstream Negative" : "Downstream Negative";
  return null;
};
