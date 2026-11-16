/**
 * Perturbations and genes with broad effects, per dataset
 * (GET /api/v1/datasets/{id}/nonspecific, API/utils/nonspecific.py).
 *
 * A broad-effect perturbation changes far more genes than most knock-downs of
 * the same dataset; a broad-effect gene is moved by far more perturbations
 * than most. Pages may hide them to focus on specific effects. The lists hold
 * every name of each gene (current and previous symbols, upper case).
 */
import { useEffect, useMemo, useState } from "react";
import Axios from "axios";
import { SERVER_ADDRESS, API_V1_PREFIX } from "../store/api/config";

const EMPTY = { perturbations: [], genes: [], available: false };
const cache = new Map(); // dataset id -> Promise of the endpoint's answer

/** The answer for one dataset (fetched once per page load). Never rejects. */
export const fetchNonspecific = (datasetId) => {
  const id = String(datasetId || "");
  if (!id) return Promise.resolve(EMPTY);
  if (!cache.has(id)) {
    const request = Axios.get(
      `${SERVER_ADDRESS}${API_V1_PREFIX}/datasets/${encodeURIComponent(id)}/nonspecific`
    )
      .then((response) => ({ ...EMPTY, ...(response.data || {}) }))
      .catch(() => {
        cache.delete(id); // try again next time
        return EMPTY;
      });
    cache.set(id, request);
  }
  return cache.get(id);
};

/** Upper-case symbol of a label: "ATF4_2" -> "ATF4". */
export const labelSymbol = (label) => String(label || "").trim().split("_")[0].toUpperCase();

/** Whether `label` (perturbation or gene label of a table) is in `set` (from mergeNonspecific). */
export const isBroad = (label, set) => {
  if (!set || set.size === 0) return false;
  const text = String(label || "").trim().toUpperCase();
  return set.has(text) || set.has(labelSymbol(text));
};

/** One set of perturbations and one of genes: broad in any of the answers. */
export const mergeNonspecific = (answers) => {
  const perturbations = new Set();
  const genes = new Set();
  let available = false;
  (answers || []).forEach((answer) => {
    if (!answer) return;
    available = available || !!answer.available;
    (answer.perturbations || []).forEach((name) => perturbations.add(String(name).toUpperCase()));
    (answer.genes || []).forEach((name) => genes.add(String(name).toUpperCase()));
  });
  return { perturbations, genes, available };
};

/**
 * Broad-effect perturbations and genes of the given datasets, merged (a label
 * counts when it is broad in any of them). Loads only while `enabled`.
 * Returns { perturbations: Set, genes: Set, available, loading }.
 */
export const useNonspecific = (datasetIds, enabled = true) => {
  const key = (Array.isArray(datasetIds) ? datasetIds : [datasetIds])
    .map((d) => (d && typeof d === "object" ? d.id : d))
    .filter(Boolean)
    .map(String)
    .sort()
    .join("\u0000");
  const [state, setState] = useState({ key: null, answers: [] });

  useEffect(() => {
    if (!enabled || !key) return undefined;
    let alive = true;
    Promise.all(key.split("\u0000").map(fetchNonspecific)).then((answers) => {
      if (alive) setState({ key, answers });
    });
    return () => {
      alive = false;
    };
  }, [key, enabled]);

  return useMemo(() => {
    const ready = state.key === key;
    return {
      ...mergeNonspecific(ready ? state.answers : []),
      loading: enabled && !!key && !ready,
    };
  }, [state, key, enabled]);
};
