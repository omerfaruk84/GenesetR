// Enrichment of the clusters of the heat map, computed by the API.
import { fetchLocalEnrichmentBatch } from "../../store/api/enrichment";
import { bestSet } from "./enrichment-utils";

/**
 * Best set of every list in one request: { name: { term, library, adjP, overlap } | null }.
 *   lists       { name: [genes] } (e.g. the clusters of a cut)
 *   background  genes the clusters were drawn from (the heat map's rows or columns)
 * Lists the API skips (fewer than 3 genes) come back as null.
 */
export const enrichClusters = async (lists, { background, libraries, signal } = {}) => {
  const answer = await fetchLocalEnrichmentBatch({
    lists,
    background,
    libraries,
    topN: 1,
    maxQ: 1,
    signal,
  });
  const out = {};
  Object.keys(lists).forEach((name) => {
    const best = bestSet(answer?.results?.[name]);
    out[name] = best ? { term: best.name, library: best.library, adjP: best.q, overlap: best.overlap } : null;
  });
  return out;
};
