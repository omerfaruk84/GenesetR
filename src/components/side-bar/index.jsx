import React, { useEffect, useMemo, useState } from "react";
import { connect, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import {
  Drawer,
  Button,
  Spacer,
  Flex,
} from "@oliasoft-open-source/react-ui-library";
import { SettingsSelector } from "./settings/settings-selector";
import { runCalculation } from "../../store/results/index";
import { ModulePathNames } from "../../store/results/enums";
import { ROUTES, drMethodKey } from "../../common/routes";
import { ShareMenu } from "../share-menu";
import { countGenes, normalizeSignatureFormula } from "../../store/api";
import { isDrugDataset } from "../../utils/perturbationKind";
import { useActiveDrugDatasets } from "../../utils/drugLabels";
import { RUN_LABELS } from "./runLabels";
import styles from "./side-bar.module.scss";

// Below this width the sidebar is a drawer over the page, closed at first
const NARROW_QUERY = "(max-width: 767px)";

const matchesNarrow = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(NARROW_QUERY).matches;

/** true while the window is narrower than 768 px */
const useNarrowScreen = () => {
  const [narrow, setNarrow] = useState(matchesNarrow);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const query = window.matchMedia(NARROW_QUERY);
    const onChange = () => setNarrow(query.matches);
    onChange();
    if (query.addEventListener) query.addEventListener("change", onChange);
    else query.addListener(onChange);
    return () => {
      if (query.removeEventListener) query.removeEventListener("change", onChange);
      else query.removeListener(onChange);
    };
  }, []);
  return narrow;
};
const SideBar = ({
  runCalculation,
  calcResults,
  coreSettings,
  multidatasetComparisonSettings,
  expressionAnalyzerSettings,
  geneRegulationCoreSettings,
  geneRegulationEnhancedSettings,
}) => {
  const [sideBarWith, setSideBarWith] = useState(300);
  const handleSideBarResize = (size) => {
    if (size > 500 || size < 250) {
      return;
    }
    setSideBarWith(size);
  };

  const location = useLocation();
  const { pathname } = location;

  // Wide screens: the sidebar sits beside the page and starts open. Narrow
  // screens: it lies over the page, starts closed and opens with its toggle.
  const narrow = useNarrowScreen();
  const [open, setOpen] = useState(() => !matchesNarrow());
  useEffect(() => {
    setOpen(!narrow);
  }, [narrow]);
  // A page can ask for the settings ("Open the settings" on a small screen)
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("genesetr:open-settings", show);
    return () => window.removeEventListener("genesetr:open-settings", show);
  }, []);
  var isCalcRunning = false;

  // Drug datasets in use (the selected one and the ticked ones): their label
  // tables are kept loaded, so tooltips, tables and links can name the drugs.
  const selectedIds = useSelector((state) =>
    [
      ...(state.settings?.correlation?.selectedDatasets || []),
      ...(state.settings?.genesignature?.selectedDatasets || []),
      ...(state.settings?.deregulatedGenes?.selectedDatasets || []),
    ].join("\u0000")
  );
  const datasetsInUse = useMemo(() => {
    const ids = new Set(selectedIds ? selectedIds.split("\u0000") : []);
    return [coreSettings.cellLine, ...(coreSettings.datasetList || []).filter((d) => ids.has(d.id))];
  }, [coreSettings.cellLine, coreSettings.datasetList, selectedIds]);
  useActiveDrugDatasets(datasetsInUse);
  const isDrug = isDrugDataset(coreSettings.cellLine);

  //We need this as we have multiple DR algorithms under DR tab
  if (pathname === ROUTES.DR) {
    isCalcRunning =
      calcResults?.[ModulePathNames?.[drMethodKey(coreSettings.currentModule)]]
        ?.running;
  } else {
    isCalcRunning = calcResults?.[ModulePathNames?.[pathname]]?.running;
  }

  // Multi-dataset gene signature runs track their state in a separate module
  if (pathname === ROUTES.GENESIGNATURE) {
    isCalcRunning =
      isCalcRunning || calcResults?.genesignatureMultiDataset?.running;
  }

  const isCorrelationRoute =
    pathname === ROUTES.CORRELATION;

  // Label of the run button (see runLabels.js)
  const getButtonLabel = () => {
    if (pathname === ROUTES.DR) {
      return RUN_LABELS.dr[coreSettings.currentModule] || RUN_LABELS.default;
    }
    return RUN_LABELS[pathname] || RUN_LABELS.default;
  };

  // Enable rules count genes the way the requests split them: any mix of new
  // lines, spaces, commas and semicolons.
  const perturbationCount = countGenes(coreSettings.peturbationList);
  const hasSignature =
    normalizeSignatureFormula(coreSettings.signatureFormula).length >= 2;
  const hasExpressionGene =
    String(expressionAnalyzerSettings?.selectedGene || "").trim().length > 0;

  let isDisabled = true;
  if (
    (isCorrelationRoute && perturbationCount >= 2) ||
    (pathname === ROUTES.DR && perturbationCount >= 10) ||
    (pathname === ROUTES.GENE_REGULATION &&
      geneRegulationCoreSettings?.selectedGene?.trim()?.length > 0) ||
    (pathname === ROUTES.GENE_REGULATION_ENHANCED &&
      geneRegulationEnhancedSettings?.selectedGene?.trim()?.length > 0 &&
      geneRegulationEnhancedSettings?.selectedExperiments?.length > 0) ||
    (pathname === ROUTES.HEATMAP && perturbationCount >= 2) ||
    (pathname === ROUTES.PATHFINDER && perturbationCount >= 2) ||
    (pathname === ROUTES.GENESIGNATURE && hasSignature) ||
    (pathname === ROUTES.DEREGULATED_GENES && perturbationCount >= 1) ||
    (pathname === ROUTES.EXPRESSIONANALYZER && hasExpressionGene) ||
    (pathname === ROUTES.MULTIDATASET_COMPARISON &&
      multidatasetComparisonSettings?.selectedGene?.trim()?.length > 0)
  )
    isDisabled = false;

  // Tell the user what is missing while the button is disabled
  let disabledReason = "";
  // What the first list holds: drugs for a drug dataset analysed by perturbation
  const listNoun = isDrug && coreSettings.dataType === "pert" ? "drugs" : "genes";
  if (isDisabled && !isCalcRunning) {
    if (isCorrelationRoute) {
      disabledReason = `Enter at least 2 ${listNoun}`;
    } else if (pathname === ROUTES.DR) {
      disabledReason = `Enter at least 10 ${listNoun}`;
    } else if (pathname === ROUTES.HEATMAP) {
      disabledReason = `Enter at least 2 ${isDrug ? "drugs" : "perturbations"}`;
    } else if (pathname === ROUTES.PATHFINDER) {
      disabledReason = "Enter at least 2 genes";
    } else if (pathname === ROUTES.GENESIGNATURE) {
      disabledReason = "Enter a gene signature";
    } else if (pathname === ROUTES.DEREGULATED_GENES) {
      disabledReason = isDrug ? "Enter at least one drug" : "Enter at least one perturbation";
    } else if (
      pathname === ROUTES.MULTIDATASET_COMPARISON ||
      pathname === ROUTES.GENE_REGULATION ||
      pathname === ROUTES.EXPRESSIONANALYZER
    ) {
      disabledReason = "Select a gene";
    } else if (pathname === ROUTES.GENE_REGULATION_ENHANCED) {
      disabledReason = "Select a gene and at least one experiment";
    }
  }

  return (
    <div className={narrow ? styles.overlayHost : undefined} data-sidebar-open={open ? "true" : "false"}>
      {narrow && open && (
        <button type="button" className={styles.scrim} aria-label="Close the settings" onClick={() => setOpen(false)} />
      )}
      <Drawer
        border
        button
        closedWidth={10}
        open={open}
        setOpen={setOpen}
        fixed={narrow}
        shadow={narrow && open}
        top={narrow ? 60 : 0}
        width={narrow ? Math.min(sideBarWith, 320) : sideBarWith}
        onResize={handleSideBarResize}
      >
        {pathname !== ROUTES.GENELISTCOMPARE &&
          !(pathname === ROUTES.DR && coreSettings.currentModule === "precomputed") && (
            <>
              <Spacer />
              <Flex justifyContent="center">
               <div data-tour="run" style={{ width: "90%" }}>
                <Button
                  label={isCalcRunning ? "Pending" : getButtonLabel()}
                  colored
                  width="100%"
                  disabled={isCalcRunning || isDisabled}
                  onClick={() => {
                    runCalculation(pathname);
                    // on a phone the result is under the drawer: close it
                    if (narrow) setOpen(false);
                  }}
                />
               </div>
              </Flex>
              {disabledReason && (
                <div
                  role="status"
                  style={{
                    textAlign: "center",
                    fontSize: "12px",
                    color: "var(--gs-warning)",
                    marginTop: "4px",
                  }}
                >
                  {disabledReason}
                </div>
              )}
            </>
          )}
        <div style={{ display: "flex", justifyContent: "center", marginTop: "4px" }}>
          <ShareMenu pathname={pathname} />
        </div>
        <Spacer />
        <div
          id="scrollableDiv"
          data-tour="settings"
          style={{
            height: "calc(100vh - 165px)",
            overflowY: "auto",
          }}
        >
          {pathname === ROUTES.DR ? (
            <SettingsSelector pathname={drMethodKey(coreSettings.currentModule)} />
          ) : (
            <SettingsSelector pathname={pathname} />
          )}
        </div>
      </Drawer>
    </div>
  );
};

const mapStateToProps = ({ calcResults, settings }) => ({
  calcResults,
  coreSettings: settings?.core ?? {},
  multidatasetComparisonSettings: settings?.multidatasetComparison ?? {},
  expressionAnalyzerSettings: settings?.expressionanalyzer ?? {},
  geneRegulationCoreSettings: settings?.geneRegulationCore ?? {},
  geneRegulationEnhancedSettings: settings?.geneRegulationEnhanced ?? {},
});

const mapDispatchToProps = {
  runCalculation,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(SideBar);

export { MainContainer as SideBar };
