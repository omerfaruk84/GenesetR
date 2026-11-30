/**
 * Facts about the application that several pages print: version, address,
 * how to cite and whom to write to. Change them here only.
 */
export const APP_VERSION = "3.0.0";
export const SITE_URL = "https://genesetr.uio.no";
export const CONTACT_EMAIL = "omerfk@ibv.uio.no";
export const GITHUB_URL = "https://github.com/omerfaruk84/GenesetR";
export const GITHUB_ISSUES_URL = `${GITHUB_URL}/issues`;

export const CITATION = {
  authors: "Kuzu OF, Saatcioglu F.",
  title: "GeneSetR: A web server for gene set analysis based on genome-wide Perturb-Seq data",
  journal: "bioRxiv 2023",
  doi: "10.1101/2023.09.18.558211",
  url: "https://www.biorxiv.org/content/10.1101/2023.09.18.558211v1",
};

export const GENESETR_CITATION = `${CITATION.authors} ${CITATION.title}. ${CITATION.journal}. doi:${CITATION.doi}`;
