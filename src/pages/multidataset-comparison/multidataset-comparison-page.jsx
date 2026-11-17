import React from "react";
import { connect } from "react-redux";
import { MultiDatasetComparison } from "../../components/multidataset-comparison/multidataset-comparison";
import styles from "./multidataset-comparison-page.module.scss";
import { ModulePathNames } from "../../store/results/enums";
import { ModuleIntro, Notice } from "../../components/ui";
import { MODULE_INTROS } from "../../components/ui/intros";
import { LoadingPage } from "../../components/loading-page";

const intro = MODULE_INTROS.multidatasetComparison;

const MultiDatasetComparisonPage = ({ multiDatasetResults, calcResults }) => {
  const state = calcResults?.["multiDatasetComparison"];
  const isCalculationRunning = state?.running;

  return (
    <div className={styles.mainView}>
      <ModuleIntro title={intro.title} description={intro.description} features={intro.features} />
      {isCalculationRunning ? (
        <LoadingPage progressMessage={state?.progressMessage} progressPercentage={state?.progressPercentage} />
      ) : multiDatasetResults ? (
        <MultiDatasetComparison data={multiDatasetResults} />
      ) : (
        !state?.error && (
          <Notice kind="info">
            Select a gene in the sidebar (and, if you like, the datasets to compare) and press "Compare datasets".
          </Notice>
        )
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults }, { path }) => ({
  calcResults,
  multiDatasetResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
  path,
});

const MainContainer = connect(mapStateToProps)(MultiDatasetComparisonPage);
export { MainContainer as MultiDatasetComparisonPage }; 