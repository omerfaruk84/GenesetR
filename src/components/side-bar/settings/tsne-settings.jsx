import React from "react";
import { connect } from "react-redux";
import { Field, Select, Slider } from "@oliasoft-open-source/react-ui-library";
import { tsneSettingsChanged } from "../../../store/settings/tsne-settings";
import { TsneSettingsTypes } from "./enums";
import styles from "./settings.module.scss";
import { AdvancedSection } from "./advanced-section";

const TsneSettings = ({ tsneSettings, coreSettings, tsneSettingsChanged }) => {
  const tsneMetricOptions = [
    {
      label: "Euclidean",
      value: "euclidean",
    },
    {
      label: "Correlation",
      value: "correlation",
    },
  ];

  return (
    <>
      <Field label="Distance Metric" helpText="Method for calculating distances between data points. Euclidean works well for most cases, while correlation is useful for gene expression data.">
        <Select
          onChange={({ target: { value } }) =>
            tsneSettingsChanged({
              settingName: TsneSettingsTypes.METRIC,
              newValue: value,
            })
          }
          options={tsneMetricOptions}
          value={tsneSettings?.metric}
        />
      </Field>

      <Field label="Perplexity" helpText="Balances attention between local and global aspects of data. Lower values focus on local structure, higher values on global structure. Typical range: 5-50.">
        <div className={styles.inputRange}>
          <Slider
            label={tsneSettings?.perplexity}
            max={300}
            min={1}
            value={tsneSettings?.perplexity}
            onChange={({ target: { value } }) =>
              tsneSettingsChanged({
                settingName: TsneSettingsTypes.PERPLEXITY,
                newValue: value,
              })
            }
          />
        </div>
      </Field>

      <AdvancedSection>
      <Field label="Learning Rate" helpText="Step size of the optimisation. Automatic (sample count / 12) suits most data.">
        <Select
          onChange={({ target: { value } }) =>
            tsneSettingsChanged({
              settingName: TsneSettingsTypes.LEARNING_RATE,
              newValue: value === "auto" ? "auto" : Number(value),
            })
          }
          options={[
            { label: "Automatic", value: "auto" },
            ...[50, 100, 200, 500, 1000].map((v) => ({ label: String(v), value: v })),
          ]}
          value={tsneSettings?.learning_rate ?? "auto"}
        />
      </Field>

      <Field label="Number Of Iterations" helpText="Maximum number of optimization iterations. More iterations may improve quality but increase computation time. Typical range: 1000-5000.">
        <div className={styles.inputRange}>
          <Slider
            label={tsneSettings?.n_iter}
            max={5000}
            min={250}
            value={tsneSettings?.n_iter}
            onChange={({ target: { value } }) =>
              tsneSettingsChanged({
                settingName: TsneSettingsTypes.NUMBER_OF_ITERATIONS,
                newValue: value,
              })
            }
          />
        </div>
      </Field>
      <Field label="Early Exaggeration" helpText="How strongly clusters are pulled apart in the first iterations (factor; default 12).">
        <div className={styles.inputRange}>
          <Slider
            label={tsneSettings?.earlyExaggeration}
            max={25}
            min={1}
            value={tsneSettings?.earlyExaggeration}
            onChange={({ target: { value } }) =>
              tsneSettingsChanged({
                settingName: TsneSettingsTypes.EARLY_EXAGGERATION,
                newValue: value,
              })
            }
          />
        </div>
      </Field>
      </AdvancedSection>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  tsneSettings: settings?.tsne ?? {},
  coreSettings: settings?.core ?? {},
});

const mapDispatchToProps = {
  tsneSettingsChanged,
};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(TsneSettings);

export { MainContainer as TsneSettings };
