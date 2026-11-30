import React from "react";
import { connect } from "react-redux";
import { Field, Select, Slider } from "@oliasoft-open-source/react-ui-library";
import { mdeSettingsChanged } from "../../../store/settings/mde-settings";
import { MdeSettingsTypes } from "./enums";
import styles from "./settings.module.scss";

const MdeSettings = ({ mdeSettings, coreSettings, mdeSettingsChanged }) => {
  const mdePreProcessingOptions = [
    {
      label: "Preserve Neighbours",
      value: "preserve_neighbors",
    },
    {
      label: "Preserve Distances",
      value: "preserve_distances",
    },
  ];
  const mdeConstraintOptions = [
    {
      label: "Standardized",
      value: "Standardized",
    },
    {
      label: "Centered",
      value: "Centered",
    },
  ];

  return (
    <>
      <Field label="Preprocessing method" helpText="Determines the embedding objective. 'Preserve Neighbors' maintains local structure, 'Preserve Distances' maintains global distances.">
        <Select
          onChange={({ target: { value } }) =>
            mdeSettingsChanged({
              settingName: MdeSettingsTypes.PREPROCESSING_METHOD,
              newValue: value,
            })
          }
          options={mdePreProcessingOptions}
          value={mdeSettings?.preprocessingMethod}
        />
      </Field>
      <Field label="MDE constraint" helpText="Data preprocessing constraint. 'Standardized' gives every axis unit variance; 'Centered' only centres the embedding.">
        <Select
          onChange={({ target: { value } }) =>
            mdeSettingsChanged({
              settingName: MdeSettingsTypes.MDE_CONTRSAINT,
              newValue: value,
            })
          }
          options={mdeConstraintOptions}
          value={mdeSettings?.pyMdeConstraint}
        />
      </Field>
      {mdeSettings?.preprocessingMethod !== "preserve_distances" && (
      <Field label="Repulsive fraction" helpText="Controls the balance between attractive and repulsive forces. Higher values increase repulsion between distant points.">
        <div className={styles.inputRange}>
          <Slider
            label={mdeSettings?.repulsiveFraction}
            max={20}
            min={0}
            value={mdeSettings?.repulsiveFraction * 20}
            onChange={({ target: { value } }) =>
              mdeSettingsChanged({
                settingName: MdeSettingsTypes.REPULSIVE_FRACTION,
                newValue: value / 20,
              })
            }
          />
        </div>
      </Field>
      )}
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  mdeSettings: settings?.mde ?? {},
  coreSettings: settings?.core ?? {},
});

const mapDispatchToProps = {
  mdeSettingsChanged,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(MdeSettings);

export { MainContainer as MdeSettings };
