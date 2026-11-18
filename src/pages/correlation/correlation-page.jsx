import React, { useState, useEffect, useMemo, useRef } from "react";
import { connect } from "react-redux";
import { runCorrCalc, runCorrCalcMultiDataset } from "../../store/api";
import { safeJsonParse } from "../../utils/jsonUtils";

import { HeatMap } from "../../components/heat-map/index";
import styles from "./correlation-page.module.scss";
import { ModulePathNames } from "../../store/results/enums";
import { DemoLink, EmptyState, ModuleIntro, Notice } from "../../components/ui";
import { MODULE_INTROS } from "../../components/ui/intros";
import { LoadingPage } from "../../components/loading-page";
import { failedDatasets, resultNotes, significantLabels } from "./trim";


const moduleDescription = MODULE_INTROS.correlation;

// Single-dataset results are the heatmap itself; multi-dataset results wrap the
// combined heatmap in `combined_data`.
const getHeatmapPayload = (parsed) =>
  parsed?.combined_data?.data ? parsed.combined_data : parsed;

// Rows with at least one |r| >= threshold against another row (trim.js)
const getSignificantGenes = (data, trimThreshold) =>
  significantLabels(
    getHeatmapPayload(safeJsonParse(data, { defaultValue: null, throwOnError: false })),
    trimThreshold
  );


const CorrelationPage = ({
  corrResults,
  correlationSettings,
  coreSettings,
  dispatch,
  calcResults,
}) => {
  const [filteredCorrResults, setFilteredCorrResults] = useState(null);
  const [trimStats, setTrimStats] = useState(null);
  const [isFilteringInProgress, setIsFilteringInProgress] = useState(false);
  // Inputs the displayed result was calculated with (stored with the result)
  const resultRequestParams = calcResults?.["corrCluster"]?.requestParams;
  const trimRequestIdRef = useRef(0); // identifies the latest trim request
  const trimInFlightRef = useRef(false);

  // Effect to handle correlation filtering ("Trim Low Correlations")
  useEffect(() => {
    // Any trim request that is still running belongs to older inputs: its
    // response must not be shown any more.
    const requestId = ++trimRequestIdRef.current;

    const stopPendingTrim = () => {
      setIsFilteringInProgress(false);
      if (trimInFlightRef.current) {
        trimInFlightRef.current = false;
        dispatch({
          type: 'calcResults/calcRunningChanged',
          payload: { module: 'corrCluster', status: false }
        });
      }
    };

    // Parse corrResults if it's a string
    const parsedCorrResults = safeJsonParse(corrResults, {
      defaultValue: null,
      throwOnError: false
    });

    if (!parsedCorrResults) {
      setFilteredCorrResults(null);
      setTrimStats(null);
      stopPendingTrim();
      return;
    }

    // If trimming is not enabled, use original results
    if (!correlationSettings?.trimEnabled) {
      setFilteredCorrResults(parsedCorrResults);
      setTrimStats(null);
      stopPendingTrim();
      return;
    }

    // Get significant genes for server-side filtering
    const significantGenes = getSignificantGenes(parsedCorrResults, correlationSettings.trimThreshold);

    if (!significantGenes || significantGenes.length < 2) {
      console.warn('Not enough significant genes found, using original data');
      setFilteredCorrResults(parsedCorrResults);
      setTrimStats(null);
      stopPendingTrim();
      return;
    }

    // Calculate original stats
    const heatmap = getHeatmapPayload(parsedCorrResults);
    const originalRowCount = Object.keys(heatmap.data.nodes).filter(
      nodeId => heatmap.data.nodes[nodeId].count === 1
    ).length;
    const originalColCount = heatmap.data.feature_names?.length || 0;
    const stats = {
      originalRows: originalRowCount,
      filteredRows: significantGenes.length,
      removedRows: originalRowCount - significantGenes.length,
      originalCols: originalColCount,
      filteredCols: significantGenes.length,
      removedCols: originalColCount - significantGenes.length
    };

    // Recalculate with exactly the inputs of the displayed result (dataset(s),
    // data type, gene subset, clustering options) - not with whatever the
    // sidebar shows now. Only the perturbation list is replaced.
    const usedCore = resultRequestParams?.core || coreSettings || {};
    const usedCorr = resultRequestParams?.correlation || correlationSettings || {};
    const usedDatasets = resultRequestParams?.datasets || correlationSettings?.selectedDatasets || [];
    const isMultiDatasetResult =
      !!parsedCorrResults?.combined_data && usedDatasets.length > 1;

    const coreParams = {
      peturbationList: significantGenes.join(';'),
      targetGeneList: usedCore.targetGeneList || "",
      dataType: usedCore.dataType || "genes",
      cellLine: usedCore.cellLine || { id: "" },
      selectedDatasets: usedDatasets,
    };

    const corrParams = {
      row_distance: usedCorr.row_distance || "euclidean",
      column_distance: usedCorr.column_distance || "euclidean",
      row_linkage: usedCorr.row_linkage || "average",
      column_linkage: usedCorr.column_linkage || "average",
      axis: usedCorr.axis || "both",
      normalize: usedCorr.normalize || false,
      write_original: usedCorr.write_original || false,
      corrType: usedCorr.corrType || "spearman",
      combineMethod: usedCorr.combineMethod || "average",
    };

    setIsFilteringInProgress(true);
    trimInFlightRef.current = true;

    // Set running state for progress indicator. The request itself is not
    // tracked by the store (disableModuleTracking), so a superseded request can
    // never switch the running state back on.
    dispatch({
      type: 'calcResults/calcRunningChanged',
      payload: { module: 'corrCluster', status: true }
    });

    const requestOptions = { disableModuleTracking: true };
    const request = isMultiDatasetResult
      ? runCorrCalcMultiDataset(coreParams, corrParams, requestOptions)
      : runCorrCalc(coreParams, corrParams, requestOptions);

    request
      .then(response => {
        if (requestId !== trimRequestIdRef.current) return; // superseded

        const parsedResponse = safeJsonParse(response, {
          defaultValue: null,
          throwOnError: false
        });

        if (!parsedResponse) {
          console.warn('No valid response received from server, falling back to original data');
        }
        // Fall back to the original data when the response is unusable; the
        // stats still show what would have been filtered.
        setFilteredCorrResults(parsedResponse || parsedCorrResults);
        setTrimStats(stats);
      })
      .catch(error => {
        if (requestId !== trimRequestIdRef.current) return; // superseded
        console.error('Error fetching filtered correlation data:', error);
        setFilteredCorrResults(parsedCorrResults);
        setTrimStats(stats);
      })
      .finally(() => {
        if (requestId !== trimRequestIdRef.current) return; // superseded
        // Always leave the loading state, whatever the outcome was
        trimInFlightRef.current = false;
        setIsFilteringInProgress(false);
        dispatch({
          type: 'calcResults/calcRunningChanged',
          payload: { module: 'corrCluster', status: false }
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corrResults, correlationSettings?.trimEnabled, correlationSettings?.trimThreshold]);

  // Check if correlation calculation is running
  const isCalculationRunning = calcResults?.["corrCluster"]?.running;
  const progressMessage = calcResults?.["corrCluster"]?.progressMessage;
  const progressPercentage = calcResults?.["corrCluster"]?.progressPercentage;

  // The stored result can be a JSON string: parse it once per result
  const parsedCorrResults = useMemo(
    () => safeJsonParse(corrResults, { defaultValue: null, throwOnError: false }),
    [corrResults]
  );

  const renderHeatmap = () => {
    const dataSource = filteredCorrResults || parsedCorrResults;
    // Multi-dataset results wrap the combined heatmap in `combined_data`
    const isMultiDataset = dataSource?.combined_data || dataSource?.dataset_scores;
    const dataToRender = isMultiDataset ? dataSource.combined_data || dataSource : dataSource;
    const datasetScores = isMultiDataset ? dataSource.dataset_scores || null : null;
    const datasets = isMultiDataset ? dataSource.datasets || null : null;
    const hasNodes = !!dataToRender?.data?.nodes;
    const hasFeatureNames = !!dataToRender?.data?.feature_names;
    if (!hasNodes || !hasFeatureNames) {
      return (
        <Notice kind="danger" title="The correlation map cannot be drawn.">
          The result is incomplete (missing {!hasNodes ? "rows" : ""}
          {!hasNodes && !hasFeatureNames ? " and " : ""}
          {!hasFeatureNames ? "columns" : ""}). Run the analysis again.
        </Notice>
      );
    }
    const failed = failedDatasets(dataSource);
    const notes = resultNotes(dataSource);
    return (
      <>
      {failed.length > 0 && (
        <Notice kind="warning" title={`${failed.length} dataset${failed.length > 1 ? "s were" : " was"} left out.`}>
          <ul>
            {failed.map(({ dataset, reason }) => (
              <li key={dataset}>
                <strong>{dataset}</strong>: {reason}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      {notes.length > 0 && (
        <Notice kind="info" title="Notes on this map.">
          <ul>
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Notice>
      )}
      <HeatMap
        graphData={dataToRender}
        showDescription={false}
        datasetScores={datasetScores}
        datasets={datasets}
        isMultiDataset={isMultiDataset}
        sameOrder
        helpTopic="correlation"
      />
      </>
    );
  };

  return (
    <div className={styles.mainView}>
      <ModuleIntro title={moduleDescription.title} description={moduleDescription.description} features={moduleDescription.features} />

      {corrResults && correlationSettings?.trimEnabled && isFilteringInProgress && (
        <Notice kind="warning" title="Filtering in progress.">
          Recalculating the correlation matrix for the significant genes.
        </Notice>
      )}

      {corrResults && correlationSettings?.trimEnabled && trimStats && !isFilteringInProgress && (
        filteredCorrResults !== corrResults ? (
          <Notice kind="info" title="Trimming active.">
            Showing genes with correlations ≥ {correlationSettings.trimThreshold} (not counting each gene with itself):{" "}
            {trimStats.filteredRows} of {trimStats.originalRows} genes, displayed as a {trimStats.filteredRows} ×{" "}
            {trimStats.filteredCols} matrix.
          </Notice>
        ) : (
          <Notice kind="warning" title="Filtering failed.">
            The server request failed. Trimming would keep {trimStats.filteredRows} of {trimStats.originalRows} genes
            with correlations ≥ {correlationSettings.trimThreshold} ({trimStats.filteredRows} ×{" "}
            {trimStats.filteredCols} matrix); the original {trimStats.originalRows} × {trimStats.originalCols} matrix
            is shown.
          </Notice>
        )
      )}

      {isCalculationRunning && (
        <LoadingPage 
          progressMessage={progressMessage}
          progressPercentage={progressPercentage}
        />
      )}
      
      {!isCalculationRunning && (
        <>
      {isFilteringInProgress ? (
        <EmptyState title="Filtering correlation data…" />
      ) : filteredCorrResults || corrResults ? (
        renderHeatmap()
      ) : (
        <Notice kind="info">
          Add at least two genes to the list in the sidebar, tick a dataset and press "Run correlation".{" "}
          <DemoLink topic="Correlation" />
        </Notice>
      )}
        </>
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults, settings }, { path }) => ({
  calcResults,
  corrResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
  correlationSettings: settings?.correlation ?? {},
  coreSettings: settings?.core ?? {},
});

const mapDispatchToProps = (dispatch) => ({
  dispatch,
});

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(CorrelationPage);
export { MainContainer as CorrelationPage };
