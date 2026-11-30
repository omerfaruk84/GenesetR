/**
 * Facts about the application that several pages print: version, address,
 * how to cite and whom to write to. Change them here only.
 */
export const APP_VERSION = "3.0.0";
export const SITE_URL = "https://genesetr.uio.no";
export const CONTACT_EMAIL = "omerfk@ibv.uio.no";
export const GITHUB_URL = "https://github.com/omerfaruk84/GenesetR";
export const GITHUB_ISSUES_URL = `${GITHUB_URL}/issues`;

// The paper on this version is not out yet. When it is, fill in
// { authors, title, journal, doi, url }: the footer and the "Methods &
// citation" text then print it instead of the site's name and address.
export const CITATION = null;

export const GENESETR_CITATION = CITATION
  ? `${CITATION.authors} ${CITATION.title}. ${CITATION.journal}. doi:${CITATION.doi}`
  : `GeneSetR v${APP_VERSION}, ${SITE_URL}`;
