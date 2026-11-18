/**
 * Joining rows of several datasets in one table (multi-dataset gene signature,
 * multi-dataset comparison).
 *
 * Datasets label the same gene differently: guide suffixes (ATF4 and ATF4_2)
 * and symbols HGNC has renamed since a dataset was processed (C7orf26 is now
 * INTS15). Rows are therefore joined on a key: the current symbol the API
 * reports for renamed labels (`renamed`: { label: current symbol }), otherwise
 * the label without its guide suffix, upper-cased.
 *
 * Datasets also spread on different z scales (registry zScale): averages
 * across datasets divide each value by the dataset's factor first
 * (`zScale` of the API: the dataset's spread relative to the reference scale),
 * so a strong effect in a narrow dataset counts as much as one in a wide one.
 */

/** "ATF4_2" -> "ATF4", "c7orf26" -> "C7ORF26". */
export const guideBase = (label) => String(label ?? "").trim().split("_")[0].toUpperCase();

/** Join key of a row label; `renamed` maps labels (or their base names) to current symbols. */
export const joinKey = (label, renamed) => {
  const text = String(label ?? "").trim();
  const current = renamed && (renamed[text] ?? renamed[guideBase(text)]);
  return current ? String(current).toUpperCase() : guideBase(text);
};

/** A usable scale factor (positive, finite) or 1. */
export const scaleFactorOf = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 1;
};

/**
 * Values of one dataset keyed by join key. `entries` are [label, value] pairs;
 * several labels of one gene (guides) give the mean of their finite values.
 * Returns { values: { key: value }, labels: { key: [label, ...] } }.
 */
export const mergeLabelValues = (entries, renamed) => {
  const sums = {};
  const labels = {};
  (entries || []).forEach(([label, value]) => {
    if (label === undefined || label === null || label === "") return;
    const key = joinKey(label, renamed);
    (labels[key] = labels[key] || []).push(String(label));
    if (typeof value !== "number" || !Number.isFinite(value)) return;
    const entry = (sums[key] = sums[key] || { total: 0, n: 0 });
    entry.total += value;
    entry.n += 1;
  });
  const values = {};
  Object.entries(labels).forEach(([key]) => {
    const entry = sums[key];
    values[key] = entry && entry.n > 0 ? entry.total / entry.n : null;
  });
  return { values, labels };
};

/** Mean of value / scale over the datasets with a finite value; null when there is none. */
export const scaledAverage = (valuesByDataset, scales) => {
  let total = 0;
  let n = 0;
  Object.entries(valuesByDataset || {}).forEach(([dataset, value]) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return;
    total += value / scaleFactorOf(scales?.[dataset]);
    n += 1;
  });
  return n > 0 ? total / n : null;
};
