import React, { useState, useEffect } from "react";
import { updateGeneLists } from "../../../store/api";
import { connect } from "react-redux";
import {
  Field,
  CheckBox,
  Select,
  TextArea,
} from "@oliasoft-open-source/react-ui-library";
import { expressionanalyzerSettingsChanged } from "../../../store/settings/expression-analyzer-settings";
import { get } from "../../../store/safeIdb";
import { ExpressionAnalyzerSettingsTypes } from "./enums";
import { AdvancedSection } from "./advanced-section";
import { MIN_TARGET_GENES } from "../../../store/api";
import { runCalculation } from "../../../store/results";
import { useLocation } from "react-router-dom";

const ExpressionAnalyzerSettings = ({
  runCalculation,
  expressionanalyzerSettings,
  expressionanalyzerSettingsChanged,
  coreSettings,
}) => {
  const [geneOptions, setGeneOptions] = useState([]);
  const corrtypeOptions = [
    {
      label: "Pearson",
      value: "pearson",
    },
    {
      label: "Spearman",
      value: "spearman",
    },
  ];
  const location = useLocation();
  const { pathname } = location;
  useEffect(() => {
    // A quick dataset switch must not let the options of the earlier dataset arrive last
    let cancelled = false;
    async function fetchDataAndPopulate() {
      let check = new Set();
      let cellline = coreSettings.cellLine.id;

      try {
        await updateGeneLists(cellline);
        if (cancelled) return;

        const perturbVal = await get("geneList_" + cellline + "_perturb");
        addToCheckSet(perturbVal, check);

        const genesVal = await get("geneList_" + cellline + "_genes");
        if (cancelled) return;
        addToCheckSet(genesVal, check);

        check.delete(""); // Remove any empty values

        // Convert the set to array, filter, and map.
        let temp = Array.from(check)
          .filter((val) => typeof val === "string" && !val.startsWith("non-"))
          .map((val) => ({ label: val, value: val }));

        // Now that all asynchronous operations are done, sort and set gene options.
        setGeneOptions(temp.sort((a, b) => a.label.localeCompare(b.label)));
      } catch (error) {
        if (!cancelled) console.error("Error populating gene options:", error);
      }
    }

    const addToCheckSet = (val, checkSet) => {
      if (val && val.size > 0) {
        for (let item of val) {
          if (item !== null && item !== undefined) checkSet.add(String(item).split("_")[0]);
        }
      }
    };

    fetchDataAndPopulate();
    return () => {
      cancelled = true;
    };
  }, [coreSettings.cellLine.id]);
  return (
    <>
      <Field label="Select a gene" helpText="Choose a gene of interest to analyze its expression regulation patterns and discover upstream/downstream regulatory relationships.">
        <Select
          onChange={({ target: { value } }) => {
            expressionanalyzerSettingsChanged({
              settingName: ExpressionAnalyzerSettingsTypes.SELECTED_GENE,
              newValue: value,
            });
            runCalculation(pathname);
          }}
          options={geneOptions}
          value={expressionanalyzerSettings?.selectedGene}
          // a gene typed or sent from another page may not be in the list yet: not a warning
          checkNonExistentValues={false}
        />
      </Field>
      <Field
        label="Correlation Algorithm"
        labelLeft
        labelWidth={150}
        helpText="Pearson measures a linear relationship and is sensitive to outliers; Spearman works on ranks and measures whether two profiles move in the same direction."
      >
        <Select
          small
          onChange={({ target: { value } }) => {
            expressionanalyzerSettingsChanged({
              settingName: ExpressionAnalyzerSettingsTypes.CORRTYPE,
              newValue: value,
            });
            runCalculation(pathname);
          }}
          options={corrtypeOptions}
          value={expressionanalyzerSettings?.corrType}
        />
      </Field>
      <AdvancedSection>
        <Field
          label="Correlation Filter"
          labelLeft
          labelWidth="130px"
          helpText={`Restricts the two correlation tabs: "Perturbation correlation" compares knock-down profiles over these genes only, "Expression correlation" compares gene responses over the knock-downs of these genes only. The Upstream and Downstream tabs are not affected. With fewer than ${MIN_TARGET_GENES} genes found the list is ignored and the precomputed genome-wide correlations are shown.`}
        >
          <TextArea
            placeholder={`At least ${MIN_TARGET_GENES} genes, separated by comma, new line, space, or semicolon.`}
            rows={6}
            resize="vertical"
            value={expressionanalyzerSettings?.targetList}
            onChange={({ target: { value } }) =>
              expressionanalyzerSettingsChanged({
                settingName: ExpressionAnalyzerSettingsTypes.TARGET_LIST,
                newValue: value,
              })
            }
          />
        </Field>

        <Field helpText="Computed for the selected dataset. Upstream and Perturbation correlation tabs: hides perturbations that change far more genes than most. Downstream and Expression correlation tabs: hides measured genes that most perturbations move.">
          <CheckBox
            label="Hide broad-effect perturbations and genes"
            onChange={({ target: { checked } }) =>
              expressionanalyzerSettingsChanged({
                settingName: ExpressionAnalyzerSettingsTypes.FILTER,
                newValue: checked,
              })
            }
            checked={expressionanalyzerSettings?.filter}
          />
        </Field>

      </AdvancedSection>

      <Field
        label="Highlight Perturbations"
        labelLeft
        labelWidth="130px"
        helpText="Select the perturbations that you would like to highlight"
      >
        <TextArea
          placeholder="Please enter the perturbation list separated by comma, new line, space, or semicolon."
          tooltip="Please enter the perturbation gene symbols separated by comma, new line, space, or semicolon."
          rows={6}
          resize="vertical"
          value={expressionanalyzerSettings?.genesTolabel}
          onChange={({ target: { value } }) =>
            expressionanalyzerSettingsChanged({
              settingName: ExpressionAnalyzerSettingsTypes.GENES_TO_LABEL,
              newValue: value,
            })
          }
        />
      </Field>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  expressionanalyzerSettings: settings?.expressionanalyzer ?? {},
  coreSettings: settings?.core ?? {},
});
const mapDispatchToProps = {
  expressionanalyzerSettingsChanged,
  runCalculation,
};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(ExpressionAnalyzerSettings);
export { MainContainer as ExpressionAnalyzerSettings };
