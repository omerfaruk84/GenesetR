import React from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { ROUTES, drMethodKey } from "../../common/routes";
import { getLastRequest } from "../../store/api";
import { ModulePathNames } from "../../store/results/enums";
import { Badge, Notice } from "../ui";

// Request fields shown as badges, with a readable label
const PARAMETER_LABELS = {
  processtype: "correlation",
  correlationType: "correlation",
  method: "method",
  dataType: "data",
  row_linkage: "row linkage",
  column_linkage: "column linkage",
  row_distance: "row distance",
  numcomponents: "components",
  min_cluster_size: "min cluster size",
  clusteringMetric: "cluster metric",
  z_score_threshold: "z threshold",
  top_n_genes: "top genes",
  average_method: "average",
  direction_mode: "direction",
  gene: "gene",
  combine: "combined by",
  depth: "depth",
};
const LIST_FIELDS = { geneList: "perturbations", targetList: "genes", perturbation_list: "perturbations" };
const VALUE_NAMES = { weighted_mean: "weighted mean", mean: "mean", median: "median", stouffer: "meta z", upstream: "upstream", downstream: "downstream" };
const DATA_TYPE_NAMES = { 1: "perturbations", 2: "gene expression", pert: "perturbations", genes: "gene expression" };

const wrap = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, margin: "0 0 12px" };

const countItems = (value) => String(value || "").split(/[;\n,]+/).filter(Boolean).length;

/**
 * Line of badges above a result: the dataset(s) and the main parameters of the
 * run that produced it, so a screenshot or a shared screen says what it shows.
 * Reads the last request of the current page (see store/api getLastRequest).
 */
const ResultBadges = () => {
  const { pathname } = useLocation();
  const currentModule = useSelector((state) => state.settings?.core?.currentModule);
  const datasetList = useSelector((state) => state.settings?.core?.datasetList) || [];
  const moduleName = pathname === ROUTES.DR ? ModulePathNames[drMethodKey(currentModule)] : ModulePathNames[pathname];
  // Re-render when the result of this page arrives or is replaced
  const hasResult = useSelector((state) => !!state.calcResults?.[moduleName]?.result);
  const running = useSelector((state) => !!state.calcResults?.[moduleName]?.running);
  if (!moduleName || !hasResult || running) return null;

  const request = getLastRequest(moduleName);
  if (!request) return null;

  const ids = [].concat(request.datasets || [], request.cell_line || []).filter(Boolean);
  const names = [...new Set(ids)].map(
    (id) => datasetList.find((d) => String(d.id).toLowerCase() === String(id).toLowerCase())?.name || id
  );

  const parameters = [];
  Object.entries(LIST_FIELDS).forEach(([field, label]) => {
    const count = countItems(request[field]);
    if (count > 0) parameters.push([label, count]);
  });
  Object.entries(PARAMETER_LABELS).forEach(([field, label]) => {
    const value = request[field];
    if (value === undefined || value === null || value === "") return;
    if (field === "combine" && names.length < 2) return;
    parameters.push([label, field === "dataType" ? DATA_TYPE_NAMES[value] || value : VALUE_NAMES[value] || String(value)]);
  });

  return (
    <div style={wrap} aria-label="Dataset and parameters of this result">
      {names.map((name) => (
        <Badge key={name} tone="accent" title="Dataset">
          {name}
        </Badge>
      ))}
      {parameters.map(([label, value]) => (
        <Badge key={label} label={label}>
          {value}
        </Badge>
      ))}
    </div>
  );
};

export { ResultBadges };

/**
 * The error of the last failed run of this page. It stays until the next run
 * (a toast alone disappears while an older result is still on screen).
 */
export const RunError = () => {
  const { pathname } = useLocation();
  const currentModule = useSelector((state) => state.settings?.core?.currentModule);
  const moduleName = pathname === ROUTES.DR ? ModulePathNames[drMethodKey(currentModule)] : ModulePathNames[pathname];
  const error = useSelector((state) => state.calcResults?.[moduleName]?.error);
  const hasResult = useSelector((state) => !!state.calcResults?.[moduleName]?.result);
  if (!moduleName || !error) return null;
  return (
    <div style={{ margin: "0 0 12px" }}>
      <Notice kind="danger" title="The last run failed">
        {error}
        {hasResult ? " The result below is from an earlier run." : ""}
      </Notice>
    </div>
  );
};
