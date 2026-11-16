// Text of the Path Explorer introduction (page and result view)
export const pathfinderDescription = {
  title: "Pathway Explorer",
  description:
    "Maps knock-down paths among your genes in the selected Perturb-seq dataset(s), for example to explain an expression signature from RNA-seq. The first list holds the perturbed starting points (genes expected to go down); the second list holds genes expected to go up and is used only as targets.",
  description2:
    "An arrow from A to B means that knocking down A changes B beyond the z cutoff in the expected direction (green: B goes down, red: B goes up). Depth 2 also finds paths through one intermediate gene. Node size reflects the number of links, node opacity the knock-down of the gene itself, and line width and opacity the size of the effect.",
  features: [
    "Maps regulatory paths between submitted genes",
    "Identifies intermediate genes that may mediate an observed signature",
    "Combines several datasets (shared links or all links)",
    "Marks nonspecific genes with broad effects in the dataset",
    "Adds interactions from BioGRID",
  ],
};
