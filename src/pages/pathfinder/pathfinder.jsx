import React from 'react';
import { connect } from 'react-redux';
import { PathFinder } from '../../components/pathfinder';
import { ModulePathNames } from '../../store/results/enums';
import styles from './pathfinder-page.module.scss';
import { DemoLink, ModuleIntro, Notice } from '../../components/ui';
import { MODULE_INTROS } from '../../components/ui/intros';
import { LoadingPage } from '../../components/loading-page';

const intro = MODULE_INTROS.pathfinder;

const PathFinderPage = ({ pathfinderResults, calcResults }) => {
  const state = calcResults?.["pathFinderGraph"];
  const isCalculationRunning = state?.running;

  return (
    <div className={styles.mainView}>
      <ModuleIntro title={intro.title} description={intro.description} features={intro.features} />
      {isCalculationRunning ? (
        <LoadingPage progressMessage={state?.progressMessage} progressPercentage={state?.progressPercentage} />
      ) : pathfinderResults ? (
        <PathFinder pathFinderGraph={pathfinderResults} />
      ) : (
        <Notice kind="info">
          Tick a dataset in the sidebar, put the genes you expect to go down in the first list (the genes you expect
          to go up, if any, in the second) and press "Find paths". <DemoLink topic="Path Explorer" />
        </Notice>
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults }, { path }) => ({
  calcResults,
  pathfinderResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
});

const MainContainer = connect(mapStateToProps)(PathFinderPage);
export { MainContainer as PathFinderPage };
