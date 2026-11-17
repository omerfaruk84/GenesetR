import * as React from "react";
import styles from "./styles.module.scss";

import {
  FaTimesCircle,
  FaQuestionCircle,
  FaExclamationCircle,
  FaCheckCircle,
} from "react-icons/fa";

import classNames from "classnames";

// A suggestion the user can act on: a real button, so it is reachable with the
// keyboard, and its full explanation (genes concerned) is read out as its label.
const Bubble = ({ className, title, onClick, children }) => (
  <button type="button" className={className} title={title} aria-label={title} onClick={onClick}>
    {children}
  </button>
);

const RenderSuggestion = function (props) {
  // Drug datasets: entries that are not treatments of the selected dataset
  if (props.genes.length > 0 && props.type === "Not among drugs") {
    const missing = props.genes[0].hugoGeneSymbol;
    const title =
      missing.length +
      (missing.length === 1 ? " entry is" : " entries are") +
      " not in this dataset. Click to remove " +
      (missing.length === 1 ? "it" : "them") +
      ". \n" +
      missing.toString();
    return (
      <Bubble className={styles.warningBubble} title={title} onClick={() => props.replaceGene(missing, "")}>
        <FaTimesCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.noChoiceLabel}>{`Not in this dataset (${missing.length})`}</span>
      </Bubble>
    );
  }

  // Names the server could not look up (it did not answer): not called invalid
  if (props.genes.length > 0 && props.type === "Unchecked") {
    const names = props.genes[0].hugoGeneSymbol;
    const title =
      names.length +
      (names.length === 1 ? " name" : " names") +
      " could not be checked because the server did not answer. They are kept; edit the list to check again. \n" +
      names.toString();
    return (
      <span className={styles.warningBubble} title={title} aria-label={title} role="status">
        <FaQuestionCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.noChoiceLabel}>{`Not checked (${names.length})`}</span>
      </span>
    );
  }

  if (
    props.genes.length > 0 &&
    props.type &&
    props.type.startsWith("Not among")
  ) {
    const missing = props.genes[0].hugoGeneSymbol;
    const isTargets = props.type === "Not among targets";
    const where = props.multipleDatasets ? "any of the selected datasets" : "this dataset";
    let title =
      missing.length +
      (isTargets
        ? (missing.length === 1 ? " gene was" : " genes were") + " not perturbed in "
        : (missing.length === 1 ? " gene was" : " genes were") + " not measured in ") +
      where +
      ". Click to remove " +
      (missing.length === 1 ? "it" : "them") +
      ". \n" +
      missing.toString();
    let onClick = () => props.replaceGene(missing, "");
    return (
      <Bubble className={styles.warningBubble} title={title} onClick={onClick}>
        <FaTimesCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.noChoiceLabel}>
          {`${isTargets ? "Not perturbed" : "Not measured"} (${missing.length})`}
        </span>
      </Bubble>
    );
  }

  if (
    props.genes.length > 0 &&
    props.type &&
    props.type.startsWith("Not exists")
  ) {
    let title =
      props.genes[0].hugoGeneSymbol.length +
      (props.type === "Not exists targets" ? " perturbations " : " genes ") +
      "were not identified. Click to remove all of them. \n" +
      props.genes[0].hugoGeneSymbol.toString();
    let onClick = () => props.replaceGene(props.genes[0].hugoGeneSymbol, "");
    return (
      <Bubble className={styles.warningBubble3} title={title} onClick={onClick}>
        <FaTimesCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.noChoiceLabel}>{"Remove All Unknowns"}</span>
      </Bubble>
    );
  }

  if (props.genes.length > 0 && props.type && props.type.startsWith("Alias")) {
    let title =
      props.genes[0].hugoGeneSymbol.length +
      (props.type === "Alias targets" ? " perturbations " : " genes ") +
      "have alias gene symbols. Click to change all of them. \n" +
      props.genes[0].hugoGeneSymbol.toString();
    let onClick = () =>
      props.replaceGene(props.genes[0].hugoGeneSymbol, props.alias);
    return (
      <Bubble className={styles.warningBubble2} title={title} onClick={onClick}>
        <FaTimesCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.noChoiceLabel}>{"Change All Alias"}</span>
      </Bubble>
    );
  }

  if (props.type && props.type.startsWith("SingleNotExists")) {
    let title = `Could not find the gene symbol '${props.genes}'. Click to remove it from the gene list.`;
    let onClick = () => props.replaceGene(props.genes, "");
    return (
      <Bubble className={styles.suggestionBubble} title={title} onClick={onClick}>
        <FaTimesCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.noChoiceLabel}>{props.genes}</span>
      </Bubble>
    );
  }

  if (props.type && props.type.startsWith("SingleAlias")) {
    let { hugoGeneSymbol } = props.genes[0];
    let title = `'${hugoGeneSymbol}' is a synonym for '${props.alias}'. Click here to replace it with the official symbol.`;
    let onClick = () => props.replaceGene(hugoGeneSymbol, props.alias);
    return (
      <Bubble className={styles.suggestionBubble} title={title} onClick={onClick}>
        <FaQuestionCircle className={styles.icon} aria-hidden="true" />
        <span className={styles.singleChoiceLabel}>{hugoGeneSymbol}</span>
        <span>{`: ${props.alias}`}</span>
      </Bubble>
    );
  }

  return null;
};

const GeneSymbolValidatorMessageChild = (props) => {
  if (props.isEmpty) {
    return null;
  }

  // No answer yet for the current text: never show "valid" before the check ran
  if (props.validatingGenes || props.suggestions === undefined) {
    return (
      <div className={styles.GeneSymbolValidator}>
        <span className={styles.pendingMessage}>
          {props.drugMode ? "Checking the drugs..." : "Validating gene symbols..."}
        </span>
      </div>
    );
  }

  if (props.suggestions && props.suggestions instanceof Error) {
    return (
      <div className={styles.GeneSymbolValidator}>
        <span className={styles.pendingMessage}>
          {props.drugMode ? "Unable to check the drugs." : "Unable to validate gene symbols."}
        </span>
      </div>
    );
  }

  if (props.suggestions && props.suggestions.length > 0) {
    return (
      <div className={styles.GeneSymbolValidator}>
        {props.suggestions.some((obj) =>
          obj.type.startsWith("SingleNotExists")
        ) && (
          <div className={styles.invalidBubble} title="Please edit the gene symbols." role="status">
            <FaExclamationCircle className={styles.icon} aria-hidden="true" />
            <span>Invalid gene symbols.</span>
          </div>
        )}

        {props.suggestions.map((suggestion, index) => (
          <RenderSuggestion
            key={index}
            genes={suggestion.genes}
            alias={suggestion.alias}
            type={suggestion.type}
            replaceGene={props.replaceGene}
            multipleDatasets={props.multipleDatasets}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={classNames(styles.GeneSymbolValidator)}>
      <div className={styles.validBubble} title="You can now submit the list." role="status">
        <FaCheckCircle className={styles.icon} aria-hidden="true" />
        <span>&nbsp;{props.drugMode ? "All drugs are in this dataset." : "All gene symbols are valid."}</span>
      </div>
    </div>
  );
};

export default class GeneSymbolValidatorMessage extends React.Component {
  render() {
    if (this.props.children) {
      return <div id="wideGeneBoxValidationStatus">{this.props.children}</div>;
    }

    return (
      <div id="geneBoxValidationStatus">
        <GeneSymbolValidatorMessageChild {...this.props} />
      </div>
    );
  }
}
