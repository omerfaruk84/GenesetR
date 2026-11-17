/**
 * Colours of the regulation networks (pathway explorer, gene regulation and
 * its alternative renderers), one set per theme. The meaning never changes and
 * is the one of the whole site: red (p.up) = the perturbation raises
 * expression, blue (p.down) = it lowers expression, violet = correlation, grey =
 * protein interaction / below threshold. Hubs and plain nodes are neutral
 * greys, so red keeps meaning "up".
 * Legends must be built from the same object that the chart is drawn with.
 */
export const networkColors = (p) => {
  const dark = p.mode === "dark";
  return {
    raise: p.up,
    lower: p.down,
    correlation: dark ? "#b39ae8" : "#6a3fd0",
    interaction: dark ? "#8e99a8" : "#7b8794",
    neutral: dark ? "#8e99a8" : "#7b8794",
    // nodes
    hub: dark ? "#c9d1db" : "#3b4450",
    node: dark ? "#8e99a8" : "#9aa3af",
    nodeBorder: p.bg,
    focus: dark ? "#ffd166" : "#f29e1f",
    focusBorder: p.text,
    // node groups around a gene of interest
    upstreamPositive: dark ? "#4da3e0" : "#0072b2",
    upstreamNegative: dark ? "#f0b429" : "#e69f00",
    downstreamPositive: dark ? "#2fc79a" : "#009e73",
    downstreamNegative: dark ? "#e495c1" : "#cc79a7",
    label: p.text,
    halo: p.bg,
    background: p.bg,
  };
};
