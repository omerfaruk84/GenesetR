/**
 * The colour tokens of global.scss as plain values, for code that cannot read
 * CSS variables: ECharts options, canvas drawing and the MUI theme. Keep the
 * two files in step.
 */
const LIGHT = {
  mode: "light",
  bg: "#ffffff",
  surface: "#ffffff",
  surfaceAlt: "#f3f5f8",
  hover: "#eef1f5",
  selected: "#e6f0fb",
  text: "#1f2733",
  muted: "#5d6877",
  faint: "#8a94a3",
  border: "#e1e5ea",
  borderStrong: "#c4c9d0",
  link: "#1565c0",
  accent: "#a63648",
  accentHover: "#8f2d3d",
  onAccent: "#ffffff",
  focus: "#1976d2",
  // "r, g, b" of the two directions (red = up / positive, blue = down /
  // negative: ColorBrewer RdBu, safe for red-green colour blindness), the
  // highlighted point, the controls and the rest (see chartStyle.js)
  upRgb: "178, 24, 43",
  downRgb: "33, 102, 172",
  up: "#b2182b",
  down: "#2166ac",
  highlightRgb: "31, 39, 51",
  controlRgb: "150, 170, 20",
  otherRgb: "170, 176, 186",
  // chart furniture
  grid: "#e6e9ee",
  axis: "#9aa3af",
  tooltipBg: "rgba(255, 255, 255, 0.97)",
  // series colours for categories (Okabe-Ito order, colour-blind safe)
  series: ["#0072b2", "#e69f00", "#009e73", "#cc79a7", "#56b4e9", "#d55e00", "#8c6bb1", "#7f7f7f", "#b8a500", "#17a398"],
};

const DARK = {
  mode: "dark",
  bg: "#14181d",
  surface: "#1c2128",
  surfaceAlt: "#232a33",
  hover: "#2b333e",
  selected: "#233549",
  text: "#e6eaf0",
  muted: "#9aa5b3",
  faint: "#6f7b8a",
  border: "#313a46",
  borderStrong: "#45505e",
  link: "#7ab8ff",
  accent: "#e0667a",
  accentHover: "#ea8394",
  onAccent: "#14181d",
  focus: "#7ab8ff",
  upRgb: "244, 109, 103",
  downRgb: "103, 169, 236",
  up: "#f46d67",
  down: "#67a9ec",
  highlightRgb: "240, 243, 247",
  controlRgb: "216, 245, 39",
  otherRgb: "150, 160, 174",
  grid: "#2a323d",
  axis: "#5b6675",
  tooltipBg: "rgba(28, 33, 40, 0.97)",
  series: ["#4da3e0", "#f0b429", "#2fc79a", "#e495c1", "#7cc8f2", "#f2854a", "#b39ae8", "#a3abb6", "#d9c93a", "#3fc9bd"],
};

export const PALETTES = { light: LIGHT, dark: DARK };

/** Palette of a theme name ("light" | "dark"). */
export const paletteOf = (theme) => (theme === "dark" ? DARK : LIGHT);

/**
 * Background and text colour of a value chip in a table: red for positive,
 * blue for negative values, stronger towards +-limit. In the light theme the
 * strongest values (|value| >= 60 % of the limit) get a dark fill with white
 * text, the others a pale fill with dark text, so the text keeps a contrast of
 * at least 4.5:1. `p` is the palette of the current theme (usePalette()).
 */
export const divergingStyle = (value, limit, p = LIGHT) => {
  if (typeof value !== "number" || !Number.isFinite(value) || !limit) return undefined;
  const t = Math.max(-1, Math.min(1, value / limit));
  const rgb = t >= 0 ? p.upRgb : p.downRgb;
  const a = Math.abs(t);
  if (p.mode === "dark") return { background: `rgba(${rgb}, ${(a * 0.55).toFixed(3)})`, color: p.text };
  if (a >= 0.6) return { background: `rgba(${rgb}, ${(0.8 + (a - 0.6) * 0.5).toFixed(3)})`, color: "#ffffff" };
  return { background: `rgba(${rgb}, ${(a * 0.55).toFixed(3)})`, color: p.text };
};
