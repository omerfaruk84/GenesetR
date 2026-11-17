import Axios from "axios";
import { SERVER_ADDRESS, API_V1_PREFIX } from "./config";

const BASE = `${SERVER_ADDRESS}${API_V1_PREFIX}`;

const apiError = (error) => {
  if (Axios.isCancel(error)) return error;
  return new Error(
    error?.response?.data?.error?.message ||
      (error?.response ? error?.message : null) ||
      "The server could not be reached. Check your connection and try again."
  );
};

const options = (body, { background, libraries, topN, maxQ }) => {
  if (Array.isArray(background) && background.length > 0) body.background = background;
  if (libraries) body.libraries = libraries;
  if (topN) body.top_n = topN;
  if (maxQ !== undefined) body.max_q = maxQ;
  return body;
};

/**
 * Over-representation of a gene list in the gene-set libraries held by the
 * API (no external service):
 * { genes, backgroundSource, libraries: { id: { name, tested, queryGenes, background,
 *   sets: [{ set, overlap, setSize, p, q, fold, genes }] } } }.
 * `background`: the genes the list was drawn from (default on the server: the
 * genes measured in the integrated datasets).
 * Rejects with an Error that carries the API's message.
 */
export const fetchLocalEnrichment = async ({ genes = [], background, libraries, topN, maxQ, signal } = {}) => {
  try {
    const body = options({ genes }, { background, libraries, topN, maxQ });
    const response = await Axios.post(`${BASE}/enrichment`, body, { signal });
    return response.data;
  } catch (error) {
    throw apiError(error);
  }
};

/**
 * The same for several lists against one background, in one request (e.g. the
 * clusters of a heatmap): { backgroundSource, results: { name: <as above> },
 * skipped: { name: genes } } (lists of fewer than 3 genes are skipped).
 *   lists  { name: [genes] }
 */
export const fetchLocalEnrichmentBatch = async ({ lists = {}, background, libraries, topN, maxQ, signal } = {}) => {
  try {
    const body = options({ lists }, { background, libraries, topN, maxQ });
    const response = await Axios.post(`${BASE}/enrichment/batch`, body, { signal });
    return response.data;
  } catch (error) {
    throw apiError(error);
  }
};

let corumPromise = null;

/**
 * How well each dataset recovers CORUM complexes:
 * { reference, maxComplexSize, datasets: { id: { genes, pairsSameComplex, auroc, precisionTop, baseline, topPairs } }, consensus }.
 * Asked once per session. Best effort: resolves to null when it is not built or the request fails.
 */
export const fetchCorumBenchmark = () => {
  if (!corumPromise) {
    corumPromise = Axios.get(`${BASE}/benchmark/corum`)
      .then((response) => response.data || null)
      .catch(() => {
        corumPromise = null;
        return null;
      });
  }
  return corumPromise;
};
