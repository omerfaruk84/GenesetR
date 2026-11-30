import React, { useCallback, useEffect } from "react";
import { connect } from "react-redux";
import {
  Field,
  Select,
  Button,
  Spacer,
} from "@oliasoft-open-source/react-ui-library";
import { coreSettingsChanged } from "../../../store/settings/core-settings";
import { CoreSettingsTypes } from "./enums";
import { useLocation } from "react-router-dom";
import { Genelist } from "../../genelist/index";
import { DatasetSelector } from "../../dataset-selector";
import { ROUTES } from "../../../common/routes";
import { isDrugDataset, perturbationTitle } from "../../../utils/perturbationKind";
import { MIN_TARGET_GENES } from "../../../store/api";

const CoreSettings = ({
  coreSettings,
  tsneResults,
  umapResults,
  mdeResults,
  pcaResults,
  coreSettingsChanged,
  module,
  SettingsSelector,
  showcellLineOptions = true,
  showPerturbationList = true,
  showGeneList = true,
  showdataTypeOptions = true,
  showgraphTypeOptions = true,
  isGeneSignature = false,
  geneListTitle = "Genes",
  perturbationListTitle = "Perturbations",
  source = "",
  wholeGenomeOnly = false,
  geneticOnly = false,
}) => {
  const childRef = React.useRef();

  const isDrug = isDrugDataset(coreSettings?.cellLine);
  const isDrResultDataset = coreSettings?.cellLine?.isDrResult === true;
  const dataTypeOptions = [
    {
      label: isDrug ? "Drugs" : "Perturbations",
      value: "pert",
    },
    {
      label: "Measured genes",
      value: "genes",
    },
  ];
  const graphTypeOptions = [
    {
      label: "2D",
      value: "2D",
    },
    {
      label: "3D",
      value: "3D",
    },
  ];

  // Help texts and list titles per page. Lists accept any mix of new lines,
  // spaces, commas and semicolons.
  const SEP = "Separate entries by new lines, spaces, commas or semicolons.";
  // "Measured genes" mode only exists on the pages that show the switch
  const byGenes = showdataTypeOptions && coreSettings?.dataType !== "pert";
  const subsetHelp = (what) =>
    `Optional. Restrict the profiles to these ${what} (at least ${MIN_TARGET_GENES}; shorter lists are ignored and all ${what} are used). ${SEP}`;
  let helpText1 = `${SEP}`;
  let helpText2 = `${SEP}`;
  perturbationListTitle = byGenes ? "Genes" : "Perturbations";
  geneListTitle = byGenes ? "Perturbations" : "Genes";

  if (source === "CORR" || source === "DR") {
    const minimum = source === "DR" ? 10 : 2;
    helpText1 = byGenes
      ? `Measured genes to compare by their response to the perturbations (at least ${minimum}). ${SEP}`
      : `Perturbations to compare by their effect on gene expression (at least ${minimum}). ${SEP}`;
    helpText2 = subsetHelp(byGenes ? "perturbations" : "measured genes");
  } else if (source === "HEATMAP") {
    helpText1 = `Perturbations shown as rows (at least 2). ${SEP}`;
    helpText2 = `Optional. Measured genes shown as columns; when empty, the perturbed genes themselves are shown. ${SEP}`;
  } else if (isGeneSignature) {
    helpText2 =
      "Your gene signature: genes joined by + (up) or - (down), for example ATF4+DDIT3-MYC.";
    geneListTitle = "Gene Signature";
  } else if (source === "PATHFINDER") {
    helpText1 = `Genes whose knock-down starts the search, e.g. hits of a CRISPR screen (at least 2). ${SEP}`;
    helpText2 = `Optional. Genes that go up; they are only reached as targets, never perturbed. ${SEP}`;
    perturbationListTitle = "Genes expected to go down";
    geneListTitle = "Genes expected to go up (targets only)";
  } else {
    helpText1 = `The list to analyse. ${SEP}`;
  }

  // Drug datasets: the perturbations are drugs (the measured genes stay genes)
  if (isDrug) {
    const drugsTitle = perturbationTitle(coreSettings.cellLine);
    const toDrugs = (text) =>
      text.replace(/Perturbations/g, "Drugs").replace(/perturbations/g, "drugs");
    if (perturbationListTitle === "Perturbations") {
      perturbationListTitle = drugsTitle;
      helpText1 =
        toDrugs(helpText1) +
        " Use the search box above the list to find a drug by name, target or mechanism.";
    }
    if (geneListTitle === "Perturbations") {
      geneListTitle = drugsTitle;
      helpText2 = toDrugs(helpText2);
    }
  }

  var location = useLocation().pathname;

  // What kind of symbols each list holds (for validation, labels and examples).
  // The "Data Type" switch only applies to the modules that show it; elsewhere
  // the first list holds perturbations and the second one genes.
  const firstListHoldsPerturbations =
    !showdataTypeOptions || coreSettings?.dataType === "pert";

  const setPerturbationList = useCallback(
    (value) => {
      coreSettingsChanged({
        settingName: CoreSettingsTypes.PETURBATION_LIST,
        newValue: value,
      });
    },
    [coreSettingsChanged]
  );

  // The Gene Signature page edits its formula; the other pages a gene list
  const secondField = isGeneSignature ? CoreSettingsTypes.SIGNATURE_FORMULA : CoreSettingsTypes.TARGET_LIST;
  const setGeneList = useCallback(
    (value) => {
      coreSettingsChanged({
        settingName: secondField,
        newValue: value,
      });
    },
    [coreSettingsChanged, secondField]
  );
  var graphData = undefined;
  if (coreSettings?.currentModule === "tsne") graphData = tsneResults;
  else if (coreSettings?.currentModule === "umap") graphData = umapResults;
  else if (coreSettings?.currentModule === "pca") graphData = pcaResults;
  else if (coreSettings?.currentModule === "mde") graphData = mdeResults;

  // Reset datasetAdded flag when a new calculation is made (different taskID)
  useEffect(() => {
    if (graphData?.taskID && graphData.taskID !== coreSettings?.lastTaskID) {
      coreSettingsChanged({
        settingName: CoreSettingsTypes.LAST_TASK_ID,
        newValue: graphData.taskID,
      });
      coreSettingsChanged({
        settingName: CoreSettingsTypes.DATASET_ADDED,
        newValue: false,
      });
    }
  }, [graphData?.taskID, coreSettings?.lastTaskID, coreSettingsChanged]);

  return (
    <>
      <div style={{ display: showcellLineOptions === true ? "block" : "none" }}>
        <DatasetSelector
          ref={childRef}
          wholeGenomeOnly={wholeGenomeOnly}
          geneticOnly={geneticOnly}
        />{" "}
        <Spacer height={5} />
      </div>
      {graphData && location === ROUTES.DR && !coreSettings?.datasetAdded ? (
        <>
          <Button
            colored="success"
            width="100%"
            label="Add the map to my datasets"
            onClick={() => {
              const drMethod = coreSettings?.currentModule?.toUpperCase() || "DR";
              // The task name already starts with the method ("UMAP: 2")
              const newName = graphData.taskName || drMethod;
              childRef?.current?.saveDataset(
                graphData.taskID,
                newName,
                graphData.dataset,
                graphData.resultShape,
                graphData.dataType
              );
              coreSettingsChanged({
                settingName: CoreSettingsTypes.DATASET_ADDED,
                newValue: true,
              });
            }}
            small
          />
          <div style={{ fontSize: 12, color: "var(--gs-muted)", marginTop: 4 }}>
            Adds the coordinates as a temporary dataset, to analyse them with the other modules. It is
            removed about a day after the analysis was first computed (an identical earlier run counts);
            run the analysis again with other settings to get a fresh copy.
          </div>
          <Spacer height={10} />
        </>
      ) : (
        ""
      )}
      <div
        style={{
          marginTop: "10px",
          display: showdataTypeOptions === true ? "block" : "none",
        }}
      >
        <Field
          label="Compare"
          labelLeft
          labelWidth="80px"
          helpText="Perturbations: compare perturbations by the genes they change. Measured genes: compare genes by how the perturbations change them."
        >
          <Select
            onChange={({ target: { value } }) =>
              coreSettingsChanged({
                settingName: CoreSettingsTypes.DATA_TYPE,
                newValue: value,
              })
            }
            disabled={coreSettings?.cellLine?.isDrResult === true}
            options={dataTypeOptions}
            value={coreSettings?.dataType}
          />
        </Field>
      </div>
      <div
        style={{ display: showPerturbationList === true ? "block" : "none" }}
      >
        <Genelist
          textTooltip={helpText1}
          listTitle={perturbationListTitle}
          setPerturbationList={setPerturbationList}
          field={CoreSettingsTypes.PETURBATION_LIST}
          isPerturbationList={firstListHoldsPerturbations}
        />
      </div>
      {showGeneList === true && source === "DR" && isDrResultDataset ? (
        <div style={{ fontSize: 12, color: "var(--gs-muted)", margin: "6px 0" }}>
          A DR result holds coordinates, not measured genes, so the second list
          (gene subset) does not apply to it.
        </div>
      ) : null}
      <div
        style={{
          display: showGeneList === true && !(source === "DR" && isDrResultDataset) ? "block" : "none",
        }}
      >
        <Genelist
          textTooltip={helpText2}
          listTitle={geneListTitle}
          setPerturbationList={setGeneList}
          field={secondField}
          isPerturbationList={!firstListHoldsPerturbations}
          isGeneSignature={isGeneSignature}
        />
      </div>
      <div
        style={{ display: showgraphTypeOptions === true ? "block" : "none" }}
      >
        <Field
          label="Graph type"
          labelLeft
          labelWidth="80px"
          helpText="Style of scatter graph."
        >
          <Select
            onChange={({ target: { value } }) =>
              coreSettingsChanged({
                settingName: CoreSettingsTypes.GRAPH_TYPE,
                newValue: value,
              })
            }
            options={graphTypeOptions}
            value={coreSettings?.graphType}
          />
        </Field>
      </div>
    </>
  );
};

const mapStateToProps = ({ settings, calcResults }) => ({
  coreSettings: settings?.core ?? {},
  tsneResults: calcResults?.["tsneGraph"]?.result ?? null,
  mdeResults: calcResults?.["mdeGraph"]?.result ?? null,
  pcaResults: calcResults?.["pcaGraph"]?.result ?? null,
  umapResults: calcResults?.["umapGraph"]?.result ?? null,
});

const mapDispatchToProps = {
  coreSettingsChanged,
};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(CoreSettings);

export { MainContainer as CoreSettings };
