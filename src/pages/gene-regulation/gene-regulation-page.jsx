import React from "react";
import { GeneRegulationEnhancedPage } from "../gene-regulation-enhanced/gene-regulation-enhanced-page";

/**
 * /gene-regulation: the gene regulation network in the dataset selected in the
 * sidebar. Same page and engine as /gene-regulation-enhanced, with one dataset.
 */
const GeneRegulationPage = ({ path }) => <GeneRegulationEnhancedPage mode="single" path={path} />;

export { GeneRegulationPage };
