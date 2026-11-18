/**
 * Robust centre and spread used to standardise scores ("Standardised score"
 * of gene signature, the standardised view of the Expression Analyzer).
 *
 * `trimmedMeanSd(values, 0.2)`: the 20 % trimmed mean (the lowest and the
 * highest 20 % of the values are left out) and a robust SD: the SD of that
 * middle 60 %, divided by the SD a standard normal has between the same
 * quantiles, so that for normally distributed values it estimates the usual
 * SD (a few extreme perturbations no longer inflate it, and z beyond ±2 keeps
 * its usual meaning). `proportion` is a fraction (0.2 = 20 % from each end),
 * not a percentage.
 */

const SQRT2PI = Math.sqrt(2 * Math.PI);
const normalPdf = (z) => Math.exp((-z * z) / 2) / SQRT2PI;

// Abramowitz and Stegun 7.1.26 (|error| < 1.5e-7)
const erf = (x) => {
  const sign = x < 0 ? -1 : 1;
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return sign * y;
};
const normalCdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));

/** z with P(Z <= z) = p, by bisection (p in (0, 1)). */
const normalQuantile = (p) => {
  let lo = -10;
  let hi = 10;
  for (let i = 0; i < 80; i += 1) {
    const mid = (lo + hi) / 2;
    if (normalCdf(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

/** SD of a standard normal truncated to its middle (1 - 2 * proportion). */
export const trimmedNormalSd = (proportion) => {
  if (!(proportion > 0)) return 1;
  const z = normalQuantile(1 - proportion);
  const variance = 1 - (2 * z * normalPdf(z)) / (1 - 2 * proportion);
  return Math.sqrt(Math.max(variance, 1e-12));
};

/**
 * { mean, std } of the finite numbers in `values` (see above). Empty input
 * gives { mean: 0, std: 1 }; a zero or undefined spread gives std 1, so
 * callers never divide by zero.
 */
export const trimmedMeanSd = (values, proportion = 0.2) => {
  const p = Number.isFinite(proportion) ? Math.min(Math.max(proportion, 0), 0.49) : 0.2;
  const sorted = (Array.isArray(values) ? values : [])
    .filter((v) => typeof v === "number" && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (sorted.length === 0) return { mean: 0, std: 1 };
  let cut = Math.floor(sorted.length * p);
  if (sorted.length - 2 * cut < 1) cut = Math.floor((sorted.length - 1) / 2);
  const kept = sorted.slice(cut, sorted.length - cut);
  const mean = kept.reduce((a, b) => a + b, 0) / kept.length;
  if (kept.length < 2) return { mean, std: 1 };
  const sd = Math.sqrt(kept.reduce((a, b) => a + (b - mean) ** 2, 0) / (kept.length - 1));
  // Only rescale when something was trimmed
  const std = cut > 0 ? sd / trimmedNormalSd(cut / sorted.length) : sd;
  return { mean, std: Number.isFinite(std) && std > 0 ? std : 1 };
};

/** (value - centre) / spread of every value; non-finite values give NaN. */
export const standardise = (values, proportion = 0.2) => {
  const { mean, std } = trimmedMeanSd(values, proportion);
  return (values || []).map((v) => (typeof v === "number" && Number.isFinite(v) ? (v - mean) / std : NaN));
};
