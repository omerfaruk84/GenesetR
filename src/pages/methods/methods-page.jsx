import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ROUTES } from "../../common/routes";
import { SectionNav } from "../../components/ui";
import { SiteFooter } from "../../components/site-footer";
import { CONTACT_EMAIL } from "../../utils/appInfo";
import { GLOSSARY } from "../../utils/glossary";
import styles from "./methods-page.module.scss";

const SECTIONS = [
  { id: "values", label: "The values" },
  { id: "datasets", label: "Datasets" },
  { id: "modules", label: "Per-dataset analyses" },
  { id: "integrated", label: "All datasets combined" },
  { id: "atlas", label: "Function atlas" },
  { id: "caveats", label: "Caveats" },
  { id: "other", label: "Drugs, cell cycle, pairs" },
  { id: "glossary", label: "Glossary" },
  { id: "privacy", label: "Privacy" },
];

/**
 * How the numbers on the site are made, in plain words, with a glossary of
 * the terms the pages use. The method of each dataset (cells, batches,
 * calibration) is on its card of the Datasets page.
 */
const MethodsPage = () => {
  const { hash } = useLocation();

  useEffect(() => {
    document.title = "Methods and glossary – GeneSetR";
    return () => {
      document.title = "GeneSetR";
    };
  }, []);

  // Open at the section or term of the address (#privacy, #term-meta-z)
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({ block: "start" });
  }, [hash]);

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1>Methods and glossary</h1>
        <p className={styles.lead}>
          How the numbers on this site are made and how to read them. The pages repeat the essentials next to their
          results; this page has the whole chain in one place.
        </p>
        <SectionNav sections={SECTIONS} />

        <section id="values" className={styles.section}>
          <h2>The values: z-scores per perturbation</h2>
          <p>
            A Perturb-seq screen sequences single cells that each carry a guide against one gene (or received one
            drug). GeneSetR reduces every screen to one table: for each perturbation, the change in expression of
            every measured gene compared with control cells, as a z-score. All analyses start from these tables.
          </p>
          <ol>
            <li>
              <strong>Cells.</strong> Raw counts of the published dataset are filtered for quality, and each cell is
              assigned to its perturbation. Cells with a non-targeting guide are the controls.
            </li>
            <li>
              <strong>Residuals against controls of the same batch.</strong> Expression is modelled with Pearson
              residuals, which account for sequencing depth, and compared with the control cells of the same batch
              (lane, sample or channel), so that batch differences do not look like perturbation effects.
            </li>
            <li>
              <strong>One profile per perturbation.</strong> The residuals of the cells of a perturbation are combined
              into one value per gene.
            </li>
            <li>
              <strong>Calibration.</strong> The same calculation is run on random groups of control cells of the same
              sizes. The values are scaled per gene so that such a null group has mean 0 and standard deviation 1.
              A z-score of 3 therefore means: three standard deviations away from what groups of unperturbed cells
              give.
            </li>
          </ol>
          <p>
            Positive z (red): the gene goes up under the perturbation. Negative z (blue): it goes down. In a
            knock-down screen (CRISPRi) or knock-out screen, a gene that <em>falls</em> when X is lost is one that X
            normally keeps up. In an activation or overexpression screen (CRISPRa, TF Atlas) the gene is switched on,
            so the reading is the reverse; these datasets are marked “gain of function”.
          </p>
          <p>
            Tables are stored rounded to two decimals. Analyses limit extreme values before they calculate (for
            example at ±3 for correlations computed on request, at ±5 for signature scores), so that one outlier does
            not decide a result; the tables show the value itself.
          </p>
        </section>

        <section id="datasets" className={styles.section}>
          <h2>Datasets and their quality</h2>
          <p>
            Every dataset is listed on the <Link to={ROUTES.DATASETS}>Datasets</Link> page with its cell line,
            perturbation type, size, citation and licence. “How it was processed” on each card gives the number of
            cells and batches, the calibration and, where the perturbed gene is measured, the median knock-down.
          </p>
          <p>
            <strong>Complex recovery</strong> is the quality measure shown on the cards: genes of the same protein
            complex (CORUM) should have similar knock-down profiles. The score is the AUROC of telling pairs within a
            complex from other pairs by the correlation of their profiles (0.5 is chance), together with the share
            of true pairs among the 1,000 most similar pairs. It is also a release gate of the processing pipeline.
          </p>
        </section>

        <section id="modules" className={styles.section}>
          <h2>Per-dataset analyses</h2>
          <dl className={styles.methods}>
            <dt>Correlation and heatmap</dt>
            <dd>
              Pearson, Spearman or Kendall correlation between the profiles of perturbations (do two knock-downs have
              the same consequences?) or of genes (do two genes respond to the same perturbations?), then
              hierarchical clustering with the distance and linkage you choose. The heatmap shows the z-scores
              themselves.
            </dd>
            <dt>Dimensionality reduction</dt>
            <dd>
              PCA, UMAP, t-SNE or MDE place the genes of a list on a plane so that similar profiles are close.
              Clusters are found with HDBSCAN, a method that also leaves points unassigned when they belong to no
              dense group. Distances between far-apart groups on UMAP, t-SNE and MDE maps carry little meaning.
            </dd>
            <dt>Gene signature</dt>
            <dd>
              The score of a perturbation is the mean z of the “+” genes minus the mean z of the “−” genes of your
              formula, standardised over all perturbations of the dataset.
            </dd>
            <dt>Deregulated genes</dt>
            <dd>
              For a set of perturbations: the genes that most of them change in the same direction (frequency, mean
              z). Over several datasets, each dataset is first put on a common scale and a direction is called only
              when all datasets agree.
            </dd>
            <dt>Gene regulation and Path Explorer</dt>
            <dd>
              An arrow from A to B means that perturbing A changes B beyond the threshold you set. This is a causal
              statement about the experiment, but not proof of a direct interaction: the effect can run through other
              genes.
            </dd>
            <dt>Enrichment</dt>
            <dd>
              Over-representation of gene sets (Hallmark, Reactome, GO biological process, CORUM) by the
              hypergeometric test, corrected with Benjamini-Hochberg within each library. The background is the genes
              the dataset measures, so a set is not called enriched merely because its genes are expressed.
            </dd>
          </dl>
        </section>

        <section id="integrated" className={styles.section}>
          <h2>All datasets combined</h2>
          <p>
            The <Link to={ROUTES.INTEGRATED}>Integrated analysis</Link>, the gene page, the{" "}
            <Link to={ROUTES.SCREEN}>In silico screen</Link> and the <Link to={ROUTES.ATLAS}>Function atlas</Link>{" "}
            combine all knock-down and knock-out datasets.
          </p>
          <dl className={styles.methods}>
            <dt>Correction for technical variation</dt>
            <dd>
              Knock-downs of genes that the cell line does not express cannot have a biological effect, yet their
              profiles share weak patterns (cell stress, guide load, batch remnants). Where a dataset has enough such
              inert knock-downs, these shared patterns are removed from every profile and the values are rescaled so
              that an inert knock-down has mean 0 and standard deviation 1. This is why a value of the integrated
              pages can differ slightly from the same value on a per-dataset page.
            </dd>
            <dt>Meta z</dt>
            <dd>
              For a pair of a perturbed gene and a measured gene: the sum of the z-scores of the datasets that have
              the pair, divided by the square root of their number (Stouffer&apos;s method). It grows when datasets
              agree and shrinks when they disagree.
            </dd>
            <dt>q and FDR</dt>
            <dd>
              q is the meta z turned into a false discovery rate with the Benjamini-Hochberg method. Of all results
              with q below 0.05, about 5 % are expected to be false.
            </dd>
            <dt>Datasets, supporting, contexts</dt>
            <dd>
              “Datasets” is how many have the pair; “supporting” is how many show the effect on their own (|z| of 2
              or more, same sign). Several datasets share a cell type, so “contexts” counts the distinct cell types
              among the supporting datasets: the honest number of independent reproductions.
            </dd>
            <dt>Gene symbols</dt>
            <dd>
              Datasets were published with the gene names of their time. Previous symbols are translated to the
              current HGNC symbol, so one gene is one row; every page accepts any name of a gene.
            </dd>
            <dt>Predicted effect</dt>
            <dd>
              For a dataset that did not perturb a gene, a linear model predicts the profile from the gene&apos;s effect
              in other contexts and from the profiles of its partners. It is offered only for datasets where the
              model beats the average profile on held-out genes, and is always labelled as a prediction.
            </dd>
          </dl>
        </section>

        <section id="atlas" className={styles.section}>
          <h2>Function atlas</h2>
          <dl className={styles.methods}>
            <dt>Two maps</dt>
            <dd>
              The knock-down map links genes whose loss has the same consequences in several datasets (members of a
              complex or pathway). The co-regulation map links genes that respond alike to perturbations. Positions
              are a layout of these links: neighbours are similar, distances across the map mean little.
            </dd>
            <dt>Modules and stability</dt>
            <dd>
              A module is a group of genes linked to each other more than to the rest. It is named after its most
              enriched gene set, or after its three most central genes. Stability says how well the module is found
              again when the map is divided with other settings (1 = always the same genes).
            </dd>
            <dt>Predicted function and confidence</dt>
            <dd>
              The closest partners of a gene vote for the gene sets they belong to. The confidence of a prediction is
              the share of equally strong predictions that are an existing annotation, measured on annotated genes
              whose own annotation was left out. Annotation is incomplete, so it is a lower bound. A prediction says
              that the gene behaves like the genes of a set, not that it is a member.
            </dd>
          </dl>
        </section>

        <section id="caveats" className={styles.section}>
          <h2>Caveats the pages flag</h2>
          <dl className={styles.methods}>
            <dt>Broad-effect perturbations and genes</dt>
            <dd>
              Some knock-downs change thousands of genes (loss of the ribosome, the proteasome, RNA polymerase), and
              some genes respond to almost anything (stress genes). In each dataset the top 5 % by number of strong
              effects (|z| above 3) are flagged as broad-effect, also called nonspecific, and can be hidden: a hit
              among them rarely says something specific about your gene.
            </dd>
            <dt>Neighbour effects</dt>
            <dd>
              CRISPRi silences a stretch of DNA around the guide. A gene whose promoter lies within 5 kb of the target
              can be silenced with it, so the profile may belong to the neighbour.
            </dd>
            <dt>Collateral knock-down</dt>
            <dd>
              A notice appears when the guides against a gene also lower the mRNA of a second gene strongly (z of −5
              or below) and that gene&apos;s own loss could explain the profile. Among members of one complex this also
              happens for real reasons, so it is a warning, not a verdict. Confirm with an independent guide or
              siRNA.
            </dd>
            <dt>Absence of an effect</dt>
            <dd>
              Small screens perturb and measure fewer genes, a weak knock-down hides an effect, and a gene that the
              cell line does not express cannot respond. A missing effect is not evidence of no regulation.
            </dd>
            <dt>mRNA, not protein or phenotype</dt>
            <dd>
              All readouts are mRNA levels a few days after the perturbation. They include indirect consequences,
              such as a change in the cell-cycle distribution.
            </dd>
          </dl>
        </section>

        <section id="other" className={styles.section}>
          <h2>Drugs, cell cycle and gene pairs</h2>
          <dl className={styles.methods}>
            <dt>Drug screen (Tahoe-100M)</dt>
            <dd>
              Cancer cell lines treated with small molecules at three doses. Profiles are z-scores per drug, dose and
              cell line against vehicle (DMSO) cells of the same plate, and pooled over cell lines and doses. “Strength” is how far a
              profile is from that of an inert treatment. Drug and knock-down connectivity is the correlation of a
              drug&apos;s profile with each knock-down profile over the genes both measure.
            </dd>
            <dt>Cell cycle</dt>
            <dd>
              Each cell is scored for S-phase and G2/M genes (Tirosh et al.). A cell is called S or G2/M when its
              score beats 95 % of random gene lists of matched expression at its sequencing depth, otherwise G1. The
              phase shares of a perturbation are compared with control cells of the same batches. Datasets without
              single cells have only the signature of the same genes in the profile.
            </dd>
            <dt>Genetic interactions</dt>
            <dd>
              For a pair of genes perturbed in the same cell, the expected profile is the sum of the two single
              profiles. The pair is classified by how the measured profile departs from it: more or less than
              additive, one gene dominating, redundant, or a new effect that neither gene shows alone.
            </dd>
            <dt>TF regulators</dt>
            <dd>
              A transcription factor is a supported activator of a gene when overexpressing it raises the gene and
              losing it lowers the gene (repressor: the reverse). Hits seen only after knock-down are often essential
              genes whose loss stresses the cell.
            </dd>
          </dl>
        </section>

        <section id="glossary" className={styles.section}>
          <h2>Glossary</h2>
          <dl className={styles.glossary}>
            {GLOSSARY.map((entry) => (
              <React.Fragment key={entry.id}>
                <dt id={`term-${entry.id}`}>{entry.term}</dt>
                <dd>{entry.text}</dd>
              </React.Fragment>
            ))}
          </dl>
        </section>

        <section id="privacy" className={styles.section}>
          <h2>Privacy and your data</h2>
          <ul>
            <li>No account, no advertising and no tracking scripts. The site sets no cookies.</li>
            <li>
              Your saved gene lists, settings and theme stay in your browser (local storage). Export the workspace
              from the top bar to keep or move them.
            </li>
            <li>
              Analyses run on the server of the University of Oslo. Gene lists you submit for an analysis are held in
              a cache for up to 24 hours so that a repeated request is answered at once. The server keeps request
              logs with the IP address, used for rate limiting and for finding errors.
            </li>
            <li>
              To see how the site is used, the server counts page views and visitors. It does not store your IP
              address for this: a visitor is a keyed hash that cannot be turned back into an address and is deleted
              after 31 days, and the network a request came from (the address without its last part) is kept for 7
              days. Your browser keeps a random session id that ties your uploaded datasets to your browser; nothing
              links it to you, and nothing is shared with third parties.
            </li>
            <li>
              Datasets you upload are visible only to your browser session and are deleted after 48 hours. Do not
              upload data that can identify a person.
            </li>
            <li>
              A shared link (permalink) stores the settings of that analysis on the server. A gene signature you
              suggest for the public collection is reviewed before it is shown.
            </li>
            <li>
              The description of a gene on the gene page is fetched by your browser from mygene.info, and “Open in
              Enrichr” sends the gene list to Enrichr; nothing else leaves the site.
            </li>
            <li>
              Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </li>
          </ul>
        </section>

        <SiteFooter />
      </div>
    </div>
  );
};

export { MethodsPage };
export default MethodsPage;
