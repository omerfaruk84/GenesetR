import React, { Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Outlet, useLocation, Navigate } from "react-router-dom";
import { ErrorBoundary } from "../error-boundary";
import { ROUTES } from "../../common/routes";
import { TopBar } from "../top-bar";
import styles from "./main-view.module.scss";
import { NotFoundPage } from "../not-found-page";
import { Spacer } from "@oliasoft-open-source/react-ui-library";
import { SideBar } from "../side-bar";
import { MainPage } from "../../pages/mainpage/mainpage";
import { UrlStateSync } from "../url-state-sync";
import { Tour } from "../tour";
import { ResultBadges, RunError } from "../result-badges";
import { lazyPage } from "../../utils/lazyPage";
import { PageTitle } from "../page-title";
import { ModulePreview } from "../ui";
import { usePageResult } from "../../store/results/usePageResult";

// Every page except the start page is a chunk of its own, downloaded when it
// is first opened, so one page does not load the libraries of all the others.
// Pages with charts also load utils/echartsAll (every ECharts part registered,
// as when all pages were in one bundle): charts that use a part they do not
// register themselves keep working whatever page was opened first.
const withCharts = (load) => () =>
  Promise.all([load(), import("../../utils/echartsAll")]).then(([page]) => page);
const chartPage = (load, name) => lazyPage(withCharts(load), name);

const CorrelationPage = chartPage(() => import("../../pages/correlation/correlation-page"), "CorrelationPage");
const GeneRegulationPage = chartPage(
  () => import("../../pages/gene-regulation/gene-regulation-page"),
  "GeneRegulationPage"
);
const GeneRegulationEnhancedPage = chartPage(
  () => import("../../pages/gene-regulation-enhanced/gene-regulation-enhanced-page"),
  "GeneRegulationEnhancedPage"
);
const PathFinderPage = chartPage(() => import("../../pages/pathfinder/pathfinder"), "PathFinderPage");
const GeneSignaturePage = chartPage(() => import("../../pages/genesignature/gene-signature-page"), "GeneSignaturePage");
const DeregulatedGenesPage = chartPage(
  () => import("../../pages/deregulated-genes/deregulated-genes-page"),
  "DeregulatedGenesPage"
);
const HeatMapPage = chartPage(() => import("../../pages/heatmap/heatmap-page"), "HeatMapPage");
const DimReductionPage = chartPage(() => import("../../pages/dim-reduction-page/dim-reduction-page"), "DimReductionPage");
const ExpressionAnalyzerPage = chartPage(
  () => import("../../pages/expressionanalyzer/expression-analyzer"),
  "ExpressionAnalyzerPage"
);
const MultiDatasetComparisonPage = chartPage(
  () => import("../../pages/multidataset-comparison/multidataset-comparison-page"),
  "MultiDatasetComparisonPage"
);
const GenelistCompare = chartPage(() => import("../genelist-compare"), "GenelistCompare");
const CellCyclePage = chartPage(() => import("../../pages/cell-cycle/cell-cycle-page"), "CellCyclePage");
const GenePage = chartPage(() => import("../../pages/gene/gene-page"), "GenePage");
const DrugPage = chartPage(() => import("../../pages/drug/drug-page"), "DrugPage");
const DatasetsPage = chartPage(() => import("../../pages/datasets/datasets-page"), "DatasetsPage");
const ProjectSignaturePage = chartPage(
  () => import("../../pages/project-signature/project-signature-page"),
  "ProjectSignaturePage"
);
const TfRegulatorsPage = chartPage(() => import("../../pages/tf-regulators/tf-regulators-page"), "TfRegulatorsPage");
const IntegratedPage = chartPage(() => import("../../pages/integrated/integrated-page"), "IntegratedPage");
const AtlasPage = chartPage(() => import("../../pages/atlas/atlas-page"), "AtlasPage");
const ScreenPage = chartPage(() => import("../../pages/screen/screen-page"), "ScreenPage");
const InteractionsPage = chartPage(() => import("../../pages/interactions/interactions-page"), "InteractionsPage");
// Pages without charts
const AboutPage = lazyPage(() => import("../../pages/aboutus/about"));
const MethodsPage = lazyPage(() => import("../../pages/methods/methods-page"));
const UploadDatasetPage = lazyPage(() => import("../../pages/upload-dataset/upload-dataset-page"));
const AskPage = lazyPage(() => import("../../pages/ask/ask-page"), "AskPage");
const PermalinkPage = lazyPage(() => import("../../pages/permalink/permalink-page"), "PermalinkPage");

const PageLoading = () => (
  <div role="status" aria-live="polite" style={{ padding: "24px 16px", color: "var(--gs-muted)", fontSize: 14 }}>
    Loading...
  </div>
);

// A rendering error in one page must not blank the whole application: the
// page area shows an error box with "Try again", the navigation keeps working,
// and moving to another page resets the boundary. It also catches a page whose
// code could not be downloaded.
const PageBoundary = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary label="This page" resetKeys={[pathname]}>
      <Suspense fallback={<PageLoading />}>{children}</Suspense>
    </ErrorBoundary>
  );
};

// The page of a module and, before its first run, a picture of an example
// result under it. Without a result the page gives up the height it reserves
// for its chart, so the picture follows the instructions directly.
const ModuleArea = () => {
  const { hasResult, running, previewKey } = usePageResult();
  const empty = !!previewKey && !hasResult && !running;
  return (
    <>
      <div className={empty ? styles.emptyModule : styles.filledModule}>
        <PageBoundary>
          <Outlet />
        </PageBoundary>
      </div>
      <ModulePreview />
    </>
  );
};

const SideBarLayout = () => (
  <div className={styles.contentWrapper}>
    <UrlStateSync />
    <Spacer />
    <div className={styles.flexContainer}>
      <SideBar />
      <div className={styles.routeContent} data-tour="result">
        <RunError />
        <ResultBadges />
        <ModuleArea />
      </div>
    </div>
  </div>
);

const MainView = () => {
  return (
    <Router>
      <div className={styles.mainView}>
        <PageTitle />
        <TopBar />
        <Tour />
        <Routes>
          <Route
            path={ROUTES.HOME}
            element={
              <div className={styles.homeContentWrapper}>
                <PageBoundary>
                  <MainPage />
                </PageBoundary>
              </div>
            }
          />
          <Route path={ROUTES.ABOUTUS} element={<PageBoundary><AboutPage /></PageBoundary>} />
          <Route path={ROUTES.METHODS} element={<PageBoundary><MethodsPage /></PageBoundary>} />
          <Route path={ROUTES.GENE} element={<PageBoundary><GenePage /></PageBoundary>} />
          <Route path={ROUTES.DRUG} element={<PageBoundary><DrugPage /></PageBoundary>} />
          <Route path={ROUTES.PERMALINK} element={<PageBoundary><PermalinkPage /></PageBoundary>} />
          <Route path={ROUTES.PROJECT_SIGNATURE} element={<PageBoundary><ProjectSignaturePage /></PageBoundary>} />
          <Route path={ROUTES.TF_REGULATORS} element={<PageBoundary><TfRegulatorsPage /></PageBoundary>} />
          <Route path={ROUTES.INTEGRATED} element={<PageBoundary><IntegratedPage /></PageBoundary>} />
          <Route path={ROUTES.ATLAS} element={<PageBoundary><AtlasPage /></PageBoundary>} />
          <Route path={ROUTES.SCREEN} element={<PageBoundary><ScreenPage /></PageBoundary>} />
          <Route path={ROUTES.INTERACTIONS} element={<PageBoundary><InteractionsPage /></PageBoundary>} />
          <Route path={ROUTES.ASK} element={<PageBoundary><AskPage /></PageBoundary>} />
          <Route path={ROUTES.DATASETS} element={<PageBoundary><DatasetsPage /></PageBoundary>} />
          <Route path={ROUTES.CELL_CYCLE} element={<PageBoundary><CellCyclePage /></PageBoundary>} />
          <Route path={ROUTES.UPLOAD_DATASET} element={<PageBoundary><UploadDatasetPage /></PageBoundary>} />
          <Route element={<SideBarLayout />}>
            <Route path={ROUTES.DR} element={<DimReductionPage />} />
            <Route
              path={ROUTES.CORRELATION}
              element={<CorrelationPage path={ROUTES.CORRELATION} />}
            />
            {/* The two trial renderers had pages of their own; the correlation
                page now uses the cluster heatmap, so their addresses lead there. */}
            <Route path="/correlation-webgl" element={<Navigate to={ROUTES.CORRELATION} replace />} />
            <Route path="/correlation-fast" element={<Navigate to={ROUTES.CORRELATION} replace />} />
            <Route
              path={ROUTES.PATHFINDER}
              element={<PathFinderPage path={ROUTES.PATHFINDER} />}
            />
            <Route
              path={ROUTES.GENESIGNATURE}
              element={<GeneSignaturePage path={ROUTES.GENESIGNATURE} />}
            />
            <Route
              path={ROUTES.DEREGULATED_GENES}
              element={<DeregulatedGenesPage path={ROUTES.DEREGULATED_GENES} />}
            />
            <Route
              path={ROUTES.EXPRESSIONANALYZER}
              element={
                <ExpressionAnalyzerPage path={ROUTES.EXPRESSIONANALYZER} />
              }
            />
            <Route
              path={ROUTES.MULTIDATASET_COMPARISON}
              element={
                <MultiDatasetComparisonPage
                  path={ROUTES.MULTIDATASET_COMPARISON}
                />
              }
            />
            <Route
              path={ROUTES.HEATMAP}
              element={<HeatMapPage path={ROUTES.HEATMAP} />}
            />
            <Route
              path={ROUTES.GENELISTCOMPARE}
              element={<GenelistCompare path={ROUTES.GENELISTCOMPARE} />}
            />
            <Route
              path={ROUTES.GENE_REGULATION}
              element={<GeneRegulationPage path={ROUTES.GENE_REGULATION} />}
            />
            <Route
              path={ROUTES.GENE_REGULATION_ENHANCED}
              element={
                <GeneRegulationEnhancedPage
                  path={ROUTES.GENE_REGULATION_ENHANCED}
                />
              }
            />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </Router>
  );
};

export { MainView };
