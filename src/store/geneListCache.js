/**
 * Freshness of the gene sets cached in IndexedDB (store/api: updateGeneLists,
 * fetchHugoGenes). The sets themselves stay under their old keys
 * (`geneList_<id>_perturb`, `geneList_<id>_genes`, `allHugoGenes`), which the
 * gene list validation and the sidebar read directly; next to them a small
 * stamp `<key>__meta` = { version, savedAt } says when and in which format they
 * were written.
 *
 * The API does not publish its data generation (API/utils/cache.py
 * data_generation() is only used inside cache keys), so a cached set is
 * refetched when it is older than GENE_CACHE_TTL_MS, when it was written by a
 * build with another GENE_CACHE_VERSION, or when it has no stamp (written
 * before this check existed). Bump GENE_CACHE_VERSION when the stored format or
 * the meaning of the sets changes.
 */

// 3: allHugoGenes is stored in upper case
export const GENE_CACHE_VERSION = 3;
export const GENE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** IndexedDB key of the stamp that belongs to a cached set. */
export const metaKey = (key) => `${key}__meta`;

/** Stamp to store next to a set written now. */
export const cacheStamp = (now = Date.now()) => ({ version: GENE_CACHE_VERSION, savedAt: now });

/**
 * True when a set written with `stamp` may still be used at time `now`.
 * A stamp from the future (clock changed) counts as stale.
 */
export const isStampFresh = (stamp, now = Date.now(), ttlMs = GENE_CACHE_TTL_MS) => {
  if (!stamp || typeof stamp !== "object") return false;
  if (stamp.version !== GENE_CACHE_VERSION) return false;
  const savedAt = Number(stamp.savedAt);
  if (!Number.isFinite(savedAt)) return false;
  const age = now - savedAt;
  return age >= 0 && age < ttlMs;
};

/** A cached set that can be used: a non-empty Set. */
export const isUsableSet = (value) => value instanceof Set && value.size > 0;
