import React, { useEffect, useState } from 'react';
import { connect } from 'react-redux';
import { PathFinder } from '../../components/pathfinder';
import { ModulePathNames } from '../../store/results/enums';
import styles from './pathfinder-page.module.scss';
import VideoHelpPage from '../../components/video-help';
import helpVideo from '../../common/videos/5.webm';
import { ModuleIntro, Notice } from '../../components/ui';
import { LoadingPage } from '../../components/loading-page';
import { coreSettingsChanged } from '../../store/settings/core-settings';
import { pathfinderDescription } from '../../components/pathfinder/description';

const moduleDescription = pathfinderDescription;
const PathFinderPage = ({ pathfinderResults, calcResults, coreSettingsChanged: setCoreSettings }) => {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(true);

  // Check if pathfinder calculation is running
  const isCalculationRunning = calcResults?.["pathFinderGraph"]?.running;

  // Close description when calculation runs or results appear
  useEffect(() => {
    if (isCalculationRunning || pathfinderResults) {
      setIsDescriptionExpanded(false);
    }
  }, [isCalculationRunning, pathfinderResults]);

  // Effect to load pending gene list from localStorage (when opened from enrichment table)
  useEffect(() => {
    // Add a small delay to ensure page is fully loaded
    const timer = setTimeout(() => {
      const pendingDataKey = `pendingGeneList_/pathfinder`;
      const pendingData = localStorage.getItem(pendingDataKey);
      
      if (pendingData) {
        try {
          const data = JSON.parse(pendingData);
          // Check if data is recent (within last 30 seconds) to avoid stale data
          if (Date.now() - data.timestamp < 30000) {
            console.log('Loading gene list from localStorage:', data);
            
            // For Path Explorer, we're setting downregulated genes (perturbation list)
            // Don't clear the upregulated genes list (target list) since both should be visible
            // Set the gene list in Redux
            setCoreSettings({
              settingName: data.settingName,
              newValue: data.value,
            });
            
            // Remove from localStorage after using
            localStorage.removeItem(pendingDataKey);
          } else {
            console.log('Pending gene list expired, removing from localStorage');
            localStorage.removeItem(pendingDataKey);
          }
        } catch (error) {
          console.error('Error loading pending gene list:', error);
          localStorage.removeItem(pendingDataKey);
        }
      }
    }, 100); // 100ms delay to ensure page is loaded

    return () => clearTimeout(timer);
  }, [setCoreSettings]);

  const progressMessage = calcResults?.["pathFinderGraph"]?.progressMessage;
  const progressPercentage = calcResults?.["pathFinderGraph"]?.progressPercentage;

  return (
    <div className={styles.mainView}>
      {isCalculationRunning && (
        <LoadingPage 
          progressMessage={progressMessage}
          progressPercentage={progressPercentage}
        />
      )}

      {!isCalculationRunning && (
      <>
      {pathfinderResults ? (
        <PathFinder pathFinderGraph={pathfinderResults} />
      ) : (
        <div>
          <ModuleIntro
            title={moduleDescription.title}
            description={[moduleDescription.description, moduleDescription.description2]}
            features={moduleDescription.features}
            expanded={isDescriptionExpanded}
            onChange={setIsDescriptionExpanded}
          />
          <Notice kind="info">
            Select a dataset in the left sidebar. Enter the perturbed starting points (genes expected to go down) in the first list; genes expected to go up go in the second list, which is used only as targets.
          </Notice>
          <VideoHelpPage videoFile={helpVideo}/>
        </div>

      )}
      </>
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults }, { path }) => ({
  calcResults,
  pathfinderResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
});

const mapDispatchToProps = (dispatch) => ({
  coreSettingsChanged: (payload) => dispatch(coreSettingsChanged(payload)),
});

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(PathFinderPage);
export { MainContainer as PathFinderPage };
