import React from 'react';
import { connect } from 'react-redux';
import { GeneSignature } from '../../components/genesignature/genesignature';
import styles from './gene-signature-page.module.scss';
import { ModulePathNames } from '../../store/results/enums';
import { DemoLink, ModuleIntro, Notice } from '../../components/ui';
import { MODULE_INTROS } from '../../components/ui/intros';
import { LoadingPage } from '../../components/loading-page';
import { normalizeGeneSignatureFormula } from '../../store/results';


const normalizeDatasetIds = (datasets = []) => {
  if (!Array.isArray(datasets)) return [];
  return datasets
    .map((ds) => {
      if (typeof ds === "object" && ds !== null) return ds.id || ds.value || String(ds);
      return String(ds);
    })
    .filter(Boolean);
};

const intro = MODULE_INTROS.genesignature;

const GeneSignaturePage = ({ 
  geneRegulationResults, 
  genesignatureSimilarResults, 
  genesignatureMultiDatasetResults,
  genesignatureSimilarLoading, 
  calcResults,
  coreSettings,
  genesignatureSettings,
  path
}) => {
  const signature = (coreSettings?.signatureFormula || "").trim();
  const formulaKey = normalizeGeneSignatureFormula(signature);
  const selectedDatasets = normalizeDatasetIds(genesignatureSettings?.selectedDatasets || []);
  const cacheForFormula = calcResults?.geneSignatureCache?.[formulaKey] || {};
  const hasCachedSelectedDatasets = selectedDatasets.some((ds) => {
    const cached = cacheForFormula?.[ds];
    return !!cached && !cached?._error;
  });

  const hasAnyResults = !!(geneRegulationResults || hasCachedSelectedDatasets || genesignatureSimilarResults);

  // Check if any gene signature calculation is running
  const isMainCalculationRunning = calcResults?.[ModulePathNames?.[path]]?.running;
  const isMultiDatasetRunning = calcResults?.["genesignatureMultiDataset"]?.running;
  const isAnyCalculationRunning = isMainCalculationRunning || isMultiDatasetRunning;

  // Get progress state from the currently running calculation
  const getProgressState = () => {
    if (isMultiDatasetRunning) {
      return {
        message: calcResults["genesignatureMultiDataset"].progressMessage,
        percentage: calcResults["genesignatureMultiDataset"].progressPercentage,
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
      {hasAnyResults ? (      
        <GeneSignature 
          data={geneRegulationResults} 
          similarData={genesignatureSimilarResults} 
          multiDatasetData={genesignatureMultiDatasetResults}
          similarLoading={genesignatureSimilarLoading}
        />
        ) : (
          <Notice kind="info">
            Write a signature in the sidebar (for example <code>HSPA5+DDIT3-TUBB</code>) or load the example, tick a
            dataset and press "Score signature". <DemoLink topic="Gene signature" />
          </Notice>
        )}
      </>
      )}
    </div>
  );
};



const mapStateToProps = ({ calcResults, settings }, { path }) => ({
  geneRegulationResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
  genesignatureSimilarResults: calcResults?.genesignatureSimilarGraph?.result ?? null,
  genesignatureMultiDatasetResults: calcResults?.genesignatureMultiDataset?.result ?? null,
  genesignatureSimilarLoading: calcResults?.genesignatureSimilarGraph?.running ?? false,
  calcResults,
  coreSettings: settings?.core ?? {},
  genesignatureSettings: settings?.genesignature ?? {},
  path,
});
const mapDispatchToProps = {};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(GeneSignaturePage);
export { MainContainer as GeneSignaturePage };
