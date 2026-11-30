import React, { useState, useEffect } from "react";

import { connect } from "react-redux";
import { ScatterPlot } from "../../components/scatterPlot";
import styles from "./dim-reduction-page.module.scss";
import * as echarts from "echarts/core";
//import GraphChart from 'echarts/charts';
import { CustomChart, LineChart, BarChart } from "echarts/charts";
import { coreSettingsChanged } from "../../store/settings/core-settings";
import {
  GridComponent,
  BrushComponent,
  LegendPlainComponent,
  LegendScrollComponent,
  VisualMapComponent,
  TransformComponent,
  TooltipComponent,
  TitleComponent,
  DataZoomComponent,
  DatasetComponent,
  ToolboxComponent,
} from "echarts/components";
import {
  CanvasRenderer,
  // SVGRenderer,
} from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { LoadingPage } from "../../components/loading-page";
import { DemoLink, ModuleIntro, Notice, Panel } from "../../components/ui";
import { MODULE_INTROS } from "../../components/ui/intros";
import { exportToolbox, useChartTheme } from "../../utils/chartTheme";
import { RUN_LABELS } from "../../components/side-bar/runLabels";
import { resultSourceText } from "./dr-helpers";


const moduleDescription = MODULE_INTROS.dr;

echarts.use([
  TitleComponent,
  LegendPlainComponent,
  LegendScrollComponent,
  CustomChart,
  BrushComponent,
  VisualMapComponent,
  TransformComponent,
  TooltipComponent,
  GridComponent,
  LineChart,
  BarChart,
  CanvasRenderer,
  DataZoomComponent,
  DatasetComponent,
  ToolboxComponent,
]);

const DimReductionPage = ({
  tsneResults,
  umapResults,
  mdeResults,
  pcaResults,
  precomputedResults,
  coreSettings,
  calcResults,
}) => {
  // Get current DR method from settings
  const currentMethod = coreSettings?.currentModule || "pca";

  // Label of the sidebar button for the selected method (see side-bar/runLabels.js)
  const drButtonLabel = RUN_LABELS.dr[currentMethod] || RUN_LABELS.default;

  const [graphoptions, setOptions] = useState({});
  const chart = useChartTheme();

  // Check if any DR calculation is running
  const isAnyCalculationRunning =
    calcResults?.["pcaGraph"]?.running ||
    calcResults?.["mdeGraph"]?.running ||
    calcResults?.["tsneGraph"]?.running ||
    calcResults?.["umapGraph"]?.running;

  // Get progress state from the currently running calculation
  const getProgressState = () => {
    if (calcResults?.["pcaGraph"]?.running) {
      return {
        message: calcResults["pcaGraph"].progressMessage,
        percentage: calcResults["pcaGraph"].progressPercentage,
      };
    } else if (calcResults?.["mdeGraph"]?.running) {
      return {
        message: calcResults["mdeGraph"].progressMessage,
        percentage: calcResults["mdeGraph"].progressPercentage,
      };
    } else if (calcResults?.["tsneGraph"]?.running) {
      return {
        message: calcResults["tsneGraph"].progressMessage,
        percentage: calcResults["tsneGraph"].progressPercentage,
      };
    } else if (calcResults?.["umapGraph"]?.running) {
      return {
        message: calcResults["umapGraph"].progressMessage,
        percentage: calcResults["umapGraph"].progressPercentage,
      };
    }
    return { message: null, percentage: null };
  };

  const progressState = getProgressState();

  // Which dataset a result was computed on (registry or DR-result names)
  const knownDatasets = [
    ...(coreSettings?.datasetList || []),
    ...(coreSettings?.drResultDatasets || []),
  ];
  const withSource = (data) => {
    const source = resultSourceText(data, knownDatasets);
    return (
      <>
        {source && <p className={styles.resultSource}>{source}</p>}
        <ScatterPlot graphData={data} />
      </>
    );
  };

  useEffect(() => {
    var cumulative_ratio = [];
    var explained_ratio = [];
    if (pcaResults && pcaResults.ratio) {
      explained_ratio = [...pcaResults.ratio].map((val) => val * 100);
      cumulative_ratio = [...explained_ratio];
      for (let i = 1; i < cumulative_ratio.length; i++)
        cumulative_ratio[i] = explained_ratio[i] + cumulative_ratio[i - 1];

      const p = chart.p;
      const axisName = { fontWeight: 500, fontSize: 13 };
      const percent = (value) => value.toFixed(2) + " %";
      setOptions({
        grid: { left: 70, right: 70, top: 46, bottom: 52 },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
        },
        // zoom with the mouse wheel only: no slider under the chart
        dataZoom: [{ type: "inside", realtime: true }],
        toolbox: exportToolbox(p, "genesetr-pca-variance"),
        legend: {
          left: 70,
          top: 8,
          itemGap: 22,
          data: ["Variance explained", "Cumulative variance explained"],
        },
        xAxis: [
          {
            type: "category",
            name: "Principal component",
            nameLocation: "center",
            nameGap: 30,
            nameTextStyle: axisName,
            // Principal components are numbered from 1
            data: explained_ratio.map((_, index) => "PC" + (index + 1)),
            axisTick: { alignWithLabel: true },
            axisLabel: { hideOverlap: true },
          },
        ],
        yAxis: [
          {
            nameRotate: 90,
            nameLocation: "center",
            nameGap: 48,
            nameTextStyle: axisName,
            type: "value",
            min: 0,
            // The axis ends on a whole tick above PC1. (It used to end exactly on
            // PC1's value, which gave a last label like "37.42318034172058 %".)
            // The step is never 0: a flat spectrum (PC1 < 2.5 %) would leave no ticks.
            max:
              Math.ceil(explained_ratio[0] / Math.max(1, Math.round(explained_ratio[0] / 5))) *
              Math.max(1, Math.round(explained_ratio[0] / 5)),
            name: "Variance explained",
            interval: Math.max(1, Math.round(explained_ratio[0] / 5)),
            axisLabel: {
              formatter: "{value} %",
            },
          },
          {
            nameRotate: 90,
            nameLocation: "center",
            nameGap: 52,
            nameTextStyle: axisName,
            name: "Cumulative variance explained",
            type: "value",
            min: 0,
            max: 100,
            interval: 20,
            // one set of grid lines (of the left axis) is enough
            splitLine: { show: false },
            axisLabel: {
              formatter: "{value} %",
            },
          },
        ],
        series: [
          {
            name: "Variance explained",
            type: "bar",
            barMaxWidth: 26,
            itemStyle: { color: p.series[0], borderRadius: [2, 2, 0, 0] },
            tooltip: { valueFormatter: percent },
            data: explained_ratio,
          },
          {
            name: "Cumulative variance explained",
            type: "line",
            yAxisIndex: 1,
            symbol: "circle",
            symbolSize: 5,
            lineStyle: { color: p.accent, width: 2 },
            itemStyle: { color: p.accent },
            tooltip: { valueFormatter: percent },
            data: cumulative_ratio,
          },
        ],
      });
    }
  }, [pcaResults, chart.p]);

  let graphdata = undefined;
  let content = undefined;

  if (currentMethod === "tsne") graphdata = tsneResults;
  else if (currentMethod === "umap") graphdata = umapResults;
  else if (currentMethod === "pca") graphdata = pcaResults;
  else if (currentMethod === "mde") graphdata = mdeResults;
  else if (currentMethod === "precomputed") graphdata = precomputedResults;

  const howTo = (name) => (
    <p>
      Enter at least 10 genes in the sidebar and press <strong>"{drButtonLabel}"</strong> to draw the {name} map.
    </p>
  );

  if (currentMethod === "tsne" && graphdata === null) {
    content = (
      <Panel title="About t-SNE" bodyClassName={styles.about}>
        <p>
          t-SNE is a non-linear method that keeps genes with similar knock-down profiles close together on the map.
          It keeps local neighbourhoods well, but the distance between groups that lie far apart means little.
        </p>
        {howTo("t-SNE")}
      </Panel>
    );
  } else if (currentMethod === "umap" && graphdata === null) {
    content = (
      <Panel title="About UMAP" bodyClassName={styles.about}>
        <p>
          UMAP is a non-linear method like t-SNE. It keeps local neighbourhoods and more of the global layout, so
          groups that lie far apart on the map also differ more in the data.
        </p>
        {howTo("UMAP")}
      </Panel>
    );
  } else if (currentMethod === "mde" && graphdata === null) {
    content = (
      <Panel title="About MDE" bodyClassName={styles.about}>
        <p>
          Minimum-distortion embedding (MDE) places the genes so that the distances on the map distort the
          distances in the data as little as possible. In our tests, PCA followed by MDE gave the best clusters at
          an acceptable computing time.
        </p>
        {howTo("MDE")}
      </Panel>
    );
  } else if (currentMethod === "pca") {
    content = (
      <div className={styles.submainView}>
        {pcaResults ? (
          <>
            {/* the map first: it is what the page is opened for */}
            {withSource(pcaResults)}

            <Panel
              title="Variance explained"
              subtitle={`${pcaResults.ratio?.length ?? 0} principal components`}
              flush
            >
              <div className={styles.scree}>
                <ReactEChartsCore
                  echarts={echarts}
                  theme={chart.theme}
                  option={graphoptions}
                  style={{ height: "100%", width: "100%" }}
                  notMerge={true}
                  lazyUpdate={true}
                />
              </div>
            </Panel>
          </>
        ) : (
          <Panel title="About PCA" bodyClassName={styles.about}>
            <img alt="PCA" src={`${process.env.PUBLIC_URL}/images/PCA.png`} className={styles.aboutImage} />
            <p>
              Principal component analysis (PCA) is a linear method: it turns the many measured values of each gene
              into a few uncorrelated axes, the principal components, ordered by the share of the variation they
              explain. The first two make the map; the bar chart shows how much each one explains.
            </p>
            {howTo("PCA")}
          </Panel>
        )}
      </div>
    );
  }

  return (
    <div className={styles.mainView}>
      <ModuleIntro title={moduleDescription.title} description={moduleDescription.description} features={moduleDescription.features} />

      {isAnyCalculationRunning && (
        <LoadingPage 
          progressMessage={progressState.message}
          progressPercentage={progressState.percentage}
        />
      )}
      
      {!isAnyCalculationRunning && (
        <>
      {!graphdata && currentMethod !== "precomputed" && (
        <Notice kind="info">
          Choose a method in the sidebar, enter at least 10 genes and press <strong>"{drButtonLabel}"</strong>.{" "}
          <DemoLink topic="Dimensionality reduction" />
        </Notice>
      )}

      {currentMethod === "pca" ? (
        <>
        {content}
        </>
      ) : currentMethod === "precomputed" ? (
        graphdata ? (
          withSource(graphdata)
        ) : (
          <>
            <Notice kind="info">
              Choose the map in the sidebar and press "Load Pre-computed Data" to see all genes of the dataset.
            </Notice>
          </>
        )
      ) : graphdata ? (
        withSource(graphdata)
      ) : (
        content
      )}
        </>
      )}
    </div>
  );
};
const mapStateToProps = ({ calcResults, settings }) => ({
  calcResults,
  coreSettings: settings?.core ?? {},
  tsneResults: calcResults?.["tsneGraph"]?.result ?? null,
  mdeResults: calcResults?.["mdeGraph"]?.result ?? null,
  pcaResults: calcResults?.["pcaGraph"]?.result ?? null,
  umapResults: calcResults?.["umapGraph"]?.result ?? null,
  precomputedResults: calcResults?.["precomputedDrGraph"]?.result ?? null,
});

const mapDispatchToProps = {
  coreSettingsChanged,
};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(DimReductionPage);
export { MainContainer as DimReductionPage };
