import React from "react";
import { connect } from "react-redux";
import { Field, Select } from "@oliasoft-open-source/react-ui-library";
import { heatMapSettingsChanged } from "../../../store/settings/heatmap-settings";
import { HeatMapSettingsTypes } from "./enums";

const LINKAGES = [
  { label: "Average", value: "average" },
  { label: "Complete", value: "complete" },
  { label: "Single", value: "single" },
  { label: "Ward", value: "ward" },
  { label: "Centroid", value: "centroid" },
  { label: "Median", value: "median" },
];
const EUCLIDEAN_ONLY = ["ward", "centroid", "median"];
const DISTANCES = [
  { label: "Euclidean", value: "euclidean" },
  { label: "Correlation", value: "correlation" },
];

/**
 * Clustering of the heatmap rows (perturbations) and columns (measured genes).
 * The z-scores are clustered as they are; both axes are clustered.
 */
const HeatMapSettings = ({ heatMapSettings, heatMapSettingsChanged }) => {
  const set = (settingName, newValue) => heatMapSettingsChanged({ settingName, newValue });

  const axisControls = (axis, label, distanceKey, linkageKey) => {
    const distance = heatMapSettings?.[distanceKey] || "euclidean";
    const linkage = heatMapSettings?.[linkageKey] || "average";
    const linkages =
      distance === "euclidean"
        ? LINKAGES
        : LINKAGES.filter((o) => !EUCLIDEAN_ONLY.includes(o.value));
    return (
      <>
        <Field
          label={`${label} distance`}
          labelLeft
          labelWidth={150}
          helpText={`Distance between ${axis} used to build the tree (default: euclidean).`}
        >
          <Select
            small
            onChange={({ target: { value } }) => {
              set(distanceKey, value);
              if (value !== "euclidean" && EUCLIDEAN_ONLY.includes(linkage)) {
                set(linkageKey, "average");
              }
            }}
            options={DISTANCES}
            value={distance}
          />
        </Field>
        <Field
          label={`${label} linkage`}
          labelLeft
          labelWidth={150}
          helpText="How clusters are merged (default: average). Ward, centroid and median need euclidean distance."
        >
          <Select
            small
            onChange={({ target: { value } }) => set(linkageKey, value)}
            options={linkages}
            value={linkage}
          />
        </Field>
      </>
    );
  };

  return (
    <>
      {axisControls(
        "perturbations",
        "Row",
        HeatMapSettingsTypes.ROW_DISTANCE,
        HeatMapSettingsTypes.ROW_LINKAGE
      )}
      {axisControls(
        "genes",
        "Column",
        HeatMapSettingsTypes.COLUMN_DISTANCE,
        HeatMapSettingsTypes.COLUMN_LINKAGE
      )}
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  heatMapSettings: settings?.heatMap ?? {},
});

const mapDispatchToProps = {
  heatMapSettingsChanged,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(HeatMapSettings);

export { MainContainer as HeatMapSettings };
