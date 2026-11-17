import React from 'react';
import { connect } from 'react-redux';
import { DeregulatedGenes } from '../../components/deregulated-genes/deregulated-genes';
import styles from './deregulated-genes-page.module.scss';
import { ModulePathNames } from '../../store/results/enums';
import { ModuleIntro, Notice } from '../../components/ui';
import { MODULE_INTROS } from '../../components/ui/intros';
import { LoadingPage } from '../../components/loading-page';

const intro = MODULE_INTROS.deregulatedGenes;

const DeregulatedGenesPage = ({
  deregulatedGenesResults,
  deregulatedGenesMultiDatasetResults,
  calcResults,
  path
}) => {
  // Check if any calculation is running
  const isMainCalculationRunning = calcResults?.[ModulePathNames?.[path]]?.running;
  const isMultiDatasetRunning = calcResults?.["deregulatedGenesMultiDataset"]?.running;
  const isAnyCalculationRunning = isMainCalculationRunning || isMultiDatasetRunning;

  // Get progress state from the currently running calculation
  const getProgressState = () => {
    if (isMultiDatasetRunning) {
      return {
        message: calcResults["deregulatedGenesMultiDataset"].progressMessage,
        percentage: calcResults["deregulatedGenesMultiDataset"].progressPercentage,
      };
    } else if (isMainCalculationRunning) {
      const moduleName = ModulePathNames?.[path];
      return {
        message: calcResults[moduleName]?.progressMessage,
        percentage: calcResults[moduleName]?.progressPercentage,
      };
    }
    return { message: null, percentage: null };
  };

  const progressState = getProgressState();

  return (
    <div className={styles.mainView}>
      <ModuleIntro title={intro.title} description={intro.description} features={intro.features} />
      {isAnyCalculationRunning && (
        <LoadingPage
          progressMessage={progressState.message}
          progressPercentage={progressState.percentage}
        />
      )}
      {!isAnyCalculationRunning && (
      <>
      {deregulatedGenesResults ? (
          <DeregulatedGenes
            data={deregulatedGenesResults}
            multiDatasetData={deregulatedGenesMultiDatasetResults}
          />
          ) : (
            <Notice kind="info">
              Tick a dataset in the sidebar, enter one or more perturbations and press "Find deregulated genes".
            </Notice>
          )}
      </>
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults }, { path }) => ({
  deregulatedGenesResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
  deregulatedGenesMultiDatasetResults: calcResults?.deregulatedGenesMultiDataset?.result ?? null,
  calcResults,
  path,
});

const mapDispatchToProps = {};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(DeregulatedGenesPage);
export { MainContainer as DeregulatedGenesPage };
