import React, { useState, useEffect } from "react";
import { updateGeneLists } from "../../../store/api";
import { connect } from "react-redux";
import {
  Field,
  Select,
  TextArea,
  CheckBox,
} from "@oliasoft-open-source/react-ui-library";
import { multidatasetComparisonSettingsChanged } from "../../../store/settings/multidataset-comparison-settings";
import { get } from "../../../store/safeIdb";
import { MultiDatasetComparisonSettingsTypes } from "./enums";
import { useLocation } from "react-router-dom";
import { ROUTES } from "../../../common/routes";
import { MIN_TARGET_GENES, comparisonDatasetIds } from "../../../store/api";

const MultiDatasetComparisonSettings = ({
  multidatasetComparisonSettings,
  multidatasetComparisonSettingsChanged,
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
    async function fetchDataAndPopulate() {
      let check = new Set();

      try {
        // Check if coreSettings and datasetList are available
        if (!coreSettings?.datasetList || coreSettings.datasetList.length === 0) {
          return;
        }

        // Get genes from all whole genome datasets
        // The compared screens: merged datasets (intersect, Union) only repeat them
        const wholeGenomeDatasets = coreSettings.datasetList
          .filter(dataset => dataset.isWholeGenome && !dataset.derived)
          .map(dataset => dataset.id);
        
        if (wholeGenomeDatasets.length === 0) {
          return;
        }
        
        for (let cellline of wholeGenomeDatasets) {
          await updateGeneLists(cellline);
          
          const perturbVal = await get("geneList_" + cellline + "_perturb");
          if (perturbVal && perturbVal.size > 0) {
            for (let item of perturbVal) {
              check.add(item.split("_")[0]);
            }
          }

          const genesVal = await get("geneList_" + cellline + "_genes");
          if (genesVal && genesVal.size > 0) {
            for (let item of genesVal) {
              check.add(item.split("_")[0]);
            }
          }
        }

        check.delete(""); // Remove any empty values

        // Convert the set to array, filter, and map
        let temp = Array.from(check)
          .filter((val) => !val.startsWith("non-"))
          .map((val) => ({ label: val, value: val }));

        // Sort gene options
        let geneOptionsArray = temp.sort((a, b) => a.label.localeCompare(b.label));

        setGeneOptions(geneOptionsArray);
        
        // Set default gene if none selected
        if (!multidatasetComparisonSettings.selectedGene && geneOptionsArray.length > 0) {
          multidatasetComparisonSettingsChanged({
            settingName: MultiDatasetComparisonSettingsTypes.SELECTED_GENE,
            // a well-known gene with clear effects, not the first of the alphabet
            newValue: (geneOptionsArray.find((option) => option.value === "ATF4") || geneOptionsArray[0]).value,
          });
        }
      } catch (error) {
        console.error("Error fetching gene lists:", error);
      }
    }

    // Only fetch data when on the multidataset comparison page and if gene options are empty
    if (pathname === ROUTES.MULTIDATASET_COMPARISON && geneOptions.length === 0) {
      fetchDataAndPopulate();
    }
  }, [pathname, geneOptions.length, coreSettings?.datasetList]);

  return (
    <>
      <Field label="Gene" labelLeft labelWidth="130px" helpText="A gene to compare across the whole-genome screens (merged datasets such as intersect and Union are left out, so no screen counts twice)">
        <Select
          value={multidatasetComparisonSettings?.selectedGene}
          isSearchable
          placeholder="Select gene..."
          options={geneOptions}
          // a gene typed or sent from another page may not be in the list yet: not a warning
          checkNonExistentValues={false}
          onChange={({ target: { value } }) => {
            multidatasetComparisonSettingsChanged({
              settingName: MultiDatasetComparisonSettingsTypes.SELECTED_GENE,
              newValue: value,
            });
          }}
        />
      </Field>

      <Field
        label="Datasets"
        helpText="The whole-genome screens to compare (merged datasets are left out, so no screen counts twice). None ticked: all of them. Applied when you run the comparison."
      >
        <div>
          {comparisonDatasetIds(coreSettings?.datasetList).map((id) => {
            const dataset = (coreSettings?.datasetList || []).find((d) => d.id === id);
            const selected = multidatasetComparisonSettings?.selectedDatasets || [];
            return (
              <CheckBox
                key={id}
                small
                label={dataset?.name || id}
                checked={selected.includes(id)}
                onChange={({ target: { checked } }) =>
                  multidatasetComparisonSettingsChanged({
                    settingName: MultiDatasetComparisonSettingsTypes.SELECTED_DATASETS,
                    newValue: checked ? [...selected.filter((d) => d !== id), id] : selected.filter((d) => d !== id),
                  })
                }
              />
            );
          })}
        </div>
      </Field>

      <Field label="Correlation" labelLeft labelWidth="130px" helpText="Pearson measures a linear relationship and is sensitive to outliers; Spearman works on ranks.">
        <Select
          value={multidatasetComparisonSettings?.corrType}
          placeholder="Select correlation type..."
          options={corrtypeOptions}
          onChange={({ target: { value } }) => {
            multidatasetComparisonSettingsChanged({
              settingName: MultiDatasetComparisonSettingsTypes.CORR_TYPE,
              newValue: value,
            });
          }}
        />
      </Field>

      <Field label="Target gene list" labelLeft labelWidth="130px" helpText={`Optional: restricts the correlations to these genes (perturbation correlation: profiles over these genes; expression correlation: responses to the knock-downs of these genes). With fewer than ${MIN_TARGET_GENES} genes found the list is ignored and the precomputed genome-wide correlations are used. Upstream and downstream effects are not affected.`}>
        <TextArea
          value={multidatasetComparisonSettings?.targetList}
          placeholder={`At least ${MIN_TARGET_GENES} genes, one per line`}
          rows={6}
          onChange={(e) => {
            multidatasetComparisonSettingsChanged({
              settingName: MultiDatasetComparisonSettingsTypes.TARGET_LIST,
              newValue: e.target.value,
            });
          }}
        />
      </Field>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  multidatasetComparisonSettings: settings?.multidatasetComparison ?? {},
  coreSettings: settings?.core ?? {},
});

const mapDispatchToProps = {
  multidatasetComparisonSettingsChanged,
};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(MultiDatasetComparisonSettings);

export { MainContainer as MultiDatasetComparisonSettings }; 