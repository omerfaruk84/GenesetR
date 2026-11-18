import React, { useMemo } from "react";
import { connect } from "react-redux";
import { HeatMap } from "../../components/heat-map/index";
import { LoadingPage } from "../../components/loading-page";
import styles from "./heatmap-page.module.scss";
import { ModulePathNames } from "../../store/results/enums";
import { DemoLink, ModuleIntro, Notice } from "../../components/ui";
import { MODULE_INTROS } from "../../components/ui/intros";
import { safeJsonParse } from "../../utils/jsonUtils";
import { resultNotes } from "../correlation/trim";

const intro = MODULE_INTROS.heatmap;

const HeatMapPage = ({ heatmapResults, calcResults }) => {
  const heatmapModuleKey = ModulePathNames?.["/heatmap"];
  const isCalculationRunning = calcResults?.[heatmapModuleKey]?.running;
  const progressMessage = calcResults?.[heatmapModuleKey]?.progressMessage ?? null;
  const progressPercentage = calcResults?.[heatmapModuleKey]?.progressPercentage ?? null;
  // Fallbacks the API applied (no target genes, metric changed, missing values)
  const notes = useMemo(
    () => resultNotes(safeJsonParse(heatmapResults, { defaultValue: null, throwOnError: false })),
    [heatmapResults]
  );

  return (
    <div className={styles.mainView}>
      <ModuleIntro title={intro.title} description={intro.description} features={intro.features} />
      {isCalculationRunning ? (
        <LoadingPage
          progressMessage={progressMessage || "Drawing the heatmap…"}
          progressPercentage={progressPercentage}
        />
      ) : heatmapResults ? (
        <>
          {notes.length > 0 && (
            <Notice kind="info" title="Notes on this heatmap.">
              <ul>
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </Notice>
          )}
          <HeatMap graphData={heatmapResults} />
        </>
      ) : (
        <Notice kind="info">
          Enter at least two perturbations (and, if you like, the genes to show) in the sidebar and press "Draw
          heatmap". <DemoLink topic="Heatmap" />
        </Notice>
      )}
    </div>
  );
};

const mapStateToProps = ({ calcResults }, { path }) => ({
  heatmapResults: calcResults?.[ModulePathNames?.[path]]?.result ?? null,
  calcResults,
});

const MainContainer = connect(mapStateToProps)(HeatMapPage);
export { MainContainer as HeatMapPage };
