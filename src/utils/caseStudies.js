/**
 * Worked examples: a question, the steps on the site that answer it and what
 * comes out. Shown on the start page (cards) and in Help (in full). Every
 * step links to the page with the example loaded, so a reader can follow it.
 * The results named here were read from the site in November 2026; they can
 * shift a little when datasets are added.
 */
import { ROUTES } from "../common/routes";
import { screenPath } from "./screen";

export const CASE_STUDIES = [
  {
    id: "unknown-gene",
    kicker: "A gene without annotation",
    title: "What does TMEM242 do?",
    summary:
      "A gene with no GO term sits among the ATP synthase subunits on the knock-down map, which predicts its function.",
    steps: [
      {
        text: "Open the gene on the Function atlas map. TMEM242 has no Gene Ontology annotation, but its knock-down has the same consequences as the knock-down of ATP5PD, OXA1L and HSPE1 in ten or more datasets.",
        link: { label: "TMEM242 on the map", to: `${ROUTES.ATLAS}?tab=map&gene=TMEM242` },
      },
      {
        text: "Its partners vote for the gene sets they belong to. The strongest prediction is “Formation of ATP by chemiosmotic coupling” (Reactome), supported by five ATP synthase subunits, with a confidence of about 35 %: one in three predictions of this strength is an existing annotation of the gene it was made for.",
        link: { label: "Gene page of TMEM242", to: `${ROUTES.GENE}?symbol=TMEM242` },
      },
      {
        text: "Check that the prediction is not a side effect: the gene page shows a notice when the guides also lower a neighbouring gene. Then look at what the knock-down changes in every dataset.",
        link: { label: "Integrated view", to: `${ROUTES.INTEGRATED}?mode=gene&symbol=TMEM242` },
      },
    ],
    outcome:
      "A testable hypothesis: TMEM242 acts in the assembly or function of the mitochondrial ATP synthase. A prediction says that the gene behaves like the genes of a set, not that it is a member.",
  },
  {
    id: "pathway-regulators",
    kicker: "A pathway",
    title: "Which genes control cholesterol synthesis?",
    summary:
      "An in silico screen recovers the SREBP pathway (SCAP, MBTPS1, MBTPS2, SREBF2) and shows what switches the programme on.",
    steps: [
      {
        text: "Start an in silico screen with the Hallmark set “Cholesterol Homeostasis”. Every perturbed gene is ranked by how far its knock-down moves the genes of the set, in all knock-down datasets combined.",
        link: { label: "Run the screen", to: screenPath({ setLibrary: "hallmark", set: "Cholesterol Homeostasis" }) },
      },
      {
        text: "Knock-downs that lower the programme are the genes it needs: SCAP (8 cell contexts), MBTPS2 (7), MBTPS1 (6) and SREBF2 (4), the known machinery that activates SREBP.",
      },
      {
        text: "Knock-downs that raise it show what holds it down: subunits of the vacuolar ATPase (ATP6V1A, ATP6V1B2, ATP6V0C), whose loss blocks the delivery of LDL cholesterol, and the enzymes HMGCS1 and HMGCR, whose loss empties the cell of sterols.",
      },
      {
        text: "Send the hits to another module to see whether they form one group.",
        link: { label: "The SREBP genes as a gene list", to: `${ROUTES.ATLAS}?tab=list&axis=pert&genes=SCAP,MBTPS1,MBTPS2,SREBF2,INSIG1,HMGCR,HMGCS1,LDLR` },
      },
    ],
    outcome:
      "Regulators of a pathway with the number of cell contexts that agree. The readout is mRNA of the pathway genes, not a cell phenotype.",
  },
  {
    id: "drug-mechanism",
    kicker: "A drug",
    title: "Does a drug's profile reveal its target?",
    summary:
      "Trametinib's profile matches the other MEK inhibitors of the screen and lowers the ERK target genes EGR1 and ETV5.",
    steps: [
      {
        text: "Open the drug. The table gives the strength of the response in each cell line at three doses; it grows with the dose in most lines.",
        link: { label: "Trametinib", to: `${ROUTES.DRUG}?id=TRAMETINIB` },
      },
      {
        text: "“Genes it changes” lists EGR1, ETV5 and PHLDA1 among the genes that fall most: immediate targets of ERK signalling, as expected for an inhibitor of MEK.",
      },
      {
        text: "“Similar drugs” ranks binimetinib (r = 0.91) and cobimetinib (r = 0.84) first: drugs with the same target have the same profile, so an unknown compound can be placed by its neighbours.",
      },
      {
        text: "“Knock-downs that mimic or reverse it” compares the drug with every genetic perturbation. Where the cell line of the knock-down screen does not depend on the drug's target, the match is weak: read it as a hint, not as proof.",
      },
    ],
    outcome:
      "A mechanism-of-action check from expression alone, and the genetic perturbations with the most similar effect.",
  },
  {
    id: "own-experiment",
    kicker: "Your own experiment",
    title: "Which perturbations reproduce my RNA-seq result?",
    summary:
      "Upload a differential-expression table and rank every knock-down and drug by how well it mimics or reverses it.",
    steps: [
      {
        text: "Open Project my signature and load a differential-expression table (DESeq2, edgeR, limma or Seurat output), or try the example.",
        link: { label: "Project my signature", to: ROUTES.PROJECT_SIGNATURE },
      },
      {
        text: "Every perturbation of the chosen datasets is scored by the correlation of its profile with your result. Positive: the perturbation mimics your condition. Negative: it reverses it.",
      },
      {
        text: "If you only have gene lists, use the In silico screen with “My gene list”: the genes that went up and the genes that went down.",
        link: { label: "In silico screen with a gene list", to: screenPath({ input: "list" }) },
      },
      {
        text: "Ask which transcription factors could drive the change: TF regulators combines TF overexpression and TF knock-down.",
        link: { label: "TF regulators", to: ROUTES.TF_REGULATORS },
      },
    ],
    outcome:
      "Candidate upstream regulators of your result, each with the datasets that support it, ready to export or send to another module.",
  },
];
