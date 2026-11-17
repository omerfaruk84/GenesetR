/**
 * Shared pieces for the score scatter charts (expression analyzer, gene
 * signature): colours that read the same for red-green colour-blind users,
 * and stable pseudo-random numbers.
 */

/**
 * "r, g, b" of the two directions (red = up / positive, blue = down /
 * negative, as in the tables) on a light background. Charts take the values of the current theme
 * from the palette instead (`useChartTheme().p.upRgb`, `.downRgb`,
 * `.highlightRgb`, `.controlRgb`, `.otherRgb`); these constants remain for code
 * that draws on a fixed light background.
 */
export const UP_RGB = "178, 24, 43";
export const DOWN_RGB = "33, 102, 172";
export const HIGHLIGHT_RGB = "31, 39, 51";
export const CONTROL_RGB = "150, 170, 20";
export const OTHER_RGB = "170, 176, 186";

export const rgba = (rgb, alpha = 1) => `rgba(${rgb}, ${alpha})`;

/**
 * A number in [0, 1) that depends only on the text (and the salt). The charts
 * thin out non-significant points and spread points vertically; with
 * Math.random() a different subset appeared, and every point jumped, whenever
 * an unrelated setting changed.
 */
export const stableUnit = (text, salt = 0) => {
  let hash = 2166136261 ^ salt;
  const value = String(text);
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Final mixing, so similar names ("RPL3", "RPL4") do not get similar numbers
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 2246822507);
  hash ^= hash >>> 13;
  return (hash >>> 0) / 4294967296;
};
