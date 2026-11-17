import React from "react";
import { connect } from "react-redux";
import { ExpressionAnalyzer } from "../../components/expressionanalyzer/expressionanalyzer";
import styles from "./expression-analyzer.module.scss";
import { ModulePathNames } from "../../store/results/enums";
import { ModuleIntro, Notice } from "../../components/ui";
import { MODULE_INTROS } from "../../components/ui/intros";

const intro = MODULE_INTROS.expressionAnalyzer;

const ExpressionAnalyzerPage = ({ geneRegulationResults }) => {
  const hasResults = Boolean(geneRegulationResults);
  return (
    <div className={styles.mainView}>
      <ModuleIntro title={intro.title} description={intro.description} features={intro.features} />
      {hasResults ? (
        <ExpressionAnalyzer
          data={geneRegulationResults}
        />
      ) : (
        <Notice kind="info">
          Select a dataset and a gene in the sidebar. The analysis runs as soon as a gene is selected; "Analyze
          expression" runs it again.
        </Notice>
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults }, { path }) => ({
  geneRegulationResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
});
const mapDispatchToProps = {};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(ExpressionAnalyzerPage);
export { MainContainer as ExpressionAnalyzerPage };
