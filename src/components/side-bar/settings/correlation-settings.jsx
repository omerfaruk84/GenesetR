import React, { useState, useEffect } from "react";
import { connect } from "react-redux";
import {
  Field,
  Select,
  CheckBox,
  Slider,
} from "@oliasoft-open-source/react-ui-library";
import { correlationSettingsChanged } from "../../../store/settings/correlation-settings";
import { CorrelationSettingsTypes } from "./enums";
import { useDebounce } from "../../../hooks/useDebounce";
import { AdvancedSection } from "./advanced-section";
import styles from "./settings.module.scss";

const CorrelationSettings = ({
  correlationSettings,
  correlationSettingsChanged,
  coreSettings,
}) => {
  // Local state for immediate slider updates
  const [localTrimThreshold, setLocalTrimThreshold] = useState(
    correlationSettings?.trimThreshold || 0.1
  );

  // Debounced value that will trigger API calls
  const debouncedTrimThreshold = useDebounce(localTrimThreshold, 800);

  // State to track when the slider is being adjusted
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [lastChangeTime, setLastChangeTime] = useState(0);

  // Update local state when settings change from outside
  useEffect(() => {
    if (correlationSettings?.trimThreshold !== undefined) {
      setLocalTrimThreshold(correlationSettings.trimThreshold);
    }
  }, [correlationSettings?.trimThreshold]);

  // Trigger API call when debounced value changes
  useEffect(() => {
    if (debouncedTrimThreshold !== correlationSettings?.trimThreshold) {
      setIsAdjusting(false);
      correlationSettingsChanged({
        settingName: CorrelationSettingsTypes.TRIM_THRESHOLD,
        newValue: debouncedTrimThreshold,
      });
    }
  }, [debouncedTrimThreshold, correlationSettings?.trimThreshold, correlationSettingsChanged]);

  // Calculate remaining time for countdown
  const getRemainingTime = () => {
    if (!isAdjusting) return 0;
    const elapsed = Date.now() - lastChangeTime;
    const remaining = Math.max(0, 800 - elapsed);
    return Math.ceil(remaining / 100);
  };

  // Update countdown timer
  const [countdown, setCountdown] = useState(0);
  
  useEffect(() => {
    if (!isAdjusting) {
      setCountdown(0);
      return;
    }

    const interval = setInterval(() => {
      const remaining = getRemainingTime();
      setCountdown(remaining);
      
      if (remaining <= 0) {
        setIsAdjusting(false);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isAdjusting, lastChangeTime]);
  const linkageMethodOptions = [
    {
      label: "Single",
      value: "single",
    },
    {
      label: "Complete",
      value: "complete",
    },
    {
      label: "Average",
      value: "average",
    },
    {
      label: "Centroid",
      value: "centroid",
    },
    {
      label: "Median",
      value: "median",
    },
    {
      label: "Ward",
      value: "ward",
    },
  ];

  const distanceMetricOptions = [
    {
      label: "Euclidean",
      value: "euclidean",
    },
    {
      label: "Correlation",
      value: "correlation",
    },
  ];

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

  // Validate selected datasets against available datasets (remove invalid ones)
  useEffect(() => {
    // All datasets that can be correlated (everything except client-side DR results)
    const allDatasets = coreSettings?.datasetList?.filter(
      (dataset) => dataset.isDrResult !== true
    ) || [];

    if (allDatasets.length === 0) {
      // No datasets available - ensure selectedDatasets is empty array
      if (correlationSettings?.selectedDatasets?.length > 0) {
        correlationSettingsChanged({
          settingName: CorrelationSettingsTypes.SELECTED_DATASETS,
          newValue: [],
        });
      }
      return;
    }

    const availableDatasetIds = allDatasets.map(d => d.id);
    const currentSelected = correlationSettings?.selectedDatasets || [];
    const validSelected = currentSelected.filter(id => availableDatasetIds.includes(id));

    // Only update if some datasets were invalid (don't auto-select if none selected)
    if (validSelected.length !== currentSelected.length) {
      correlationSettingsChanged({
        settingName: CorrelationSettingsTypes.SELECTED_DATASETS,
        newValue: validSelected,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coreSettings?.datasetList, correlationSettingsChanged]);

  // A correlation matrix is symmetric: rows and columns are clustered alike
  // and kept in the same order, so one distance and one linkage are enough.
  const setClustering = (distance, linkage) => {
    const euclideanOnly = ["ward", "centroid", "median"];
    const safeLinkage =
      distance !== "euclidean" && euclideanOnly.includes(linkage) ? "average" : linkage;
    [
      [CorrelationSettingsTypes.ROW_DISTANCE, distance],
      [CorrelationSettingsTypes.COLUMN_DISTANCE, distance],
      [CorrelationSettingsTypes.ROW_LINKAGE, safeLinkage],
      [CorrelationSettingsTypes.COLUMN_LINKAGE, safeLinkage],
    ].forEach(([settingName, newValue]) =>
      correlationSettingsChanged({ settingName, newValue })
    );
  };
  const distance = correlationSettings?.row_distance || "euclidean";
  const linkage = correlationSettings?.row_linkage || "average";
  const linkageChoices =
    distance === "euclidean"
      ? linkageMethodOptions
      : linkageMethodOptions.filter((o) => !["ward", "centroid", "median"].includes(o.value));

  return (
    <>
      <Field
        label="Correlation"
        labelLeft
        labelWidth={150}
        helpText="Pearson measures linear agreement and is sensitive to outliers; Spearman compares ranks and is more robust."
      >
        <Select
          small
          onChange={({ target: { value } }) =>
            correlationSettingsChanged({
              settingName: CorrelationSettingsTypes.CORRTYPE,
              newValue: value,
            })
          }
          options={corrtypeOptions}
          value={correlationSettings?.corrType}
        />
      </Field>

      <Field
        labelLeft
        labelWidth={165}
        label="Trim Low Correlations"
        helpText="Remove rows and columns that don't have any meaningful correlation values above the threshold. Ignores perfect correlations (±1) to focus on significant partial correlations and reduces heatmap size."
      >
        <CheckBox
          small
          onChange={({ target: { checked } }) =>
            correlationSettingsChanged({
              settingName: CorrelationSettingsTypes.TRIM_ENABLED,
              newValue: checked,
            })
          }
          checked={correlationSettings?.trimEnabled}
        />
      </Field>
      
      {correlationSettings?.trimEnabled && (
        <Field
          label="Trim Threshold"
          labelLeft
          labelWidth={150}
          helpText={`Remove rows/columns with no meaningful correlations above ${localTrimThreshold.toFixed(2)} (excludes ±1 values). Range: 0.05 - 0.2`}
        >
          <div className={styles.inputRange}>
            <Slider
              label={localTrimThreshold.toFixed(2)}
              max={40}
              min={10}
              value={localTrimThreshold * 200}
              onChange={({ target: { value } }) => {
                const newValue = value / 200;
                setLocalTrimThreshold(newValue);
                setIsAdjusting(true);
                setLastChangeTime(Date.now());
              }}
            />
            {isAdjusting && debouncedTrimThreshold !== localTrimThreshold && (
              <div style={{ 
                fontSize: '12px', 
                color: 'var(--gs-muted)', 
                marginTop: '4px',
                fontStyle: 'italic'
              }}>
                Updating in {countdown * 100}ms...
              </div>
            )}
          </div>
        </Field>
      )}

      <AdvancedSection title="Clustering">
        <Field
          label="Distance"
          labelLeft
          labelWidth={150}
          helpText="Distance between the correlation profiles of two entries, used to build the tree (default: euclidean)."
        >
          <Select
            small
            onChange={({ target: { value } }) => setClustering(value, linkage)}
            options={distanceMetricOptions}
            value={distance}
          />
        </Field>
        <Field
          label="Linkage"
          labelLeft
          labelWidth={150}
          helpText="How clusters are merged (default: average). Ward, centroid and median need euclidean distance."
        >
          <Select
            small
            onChange={({ target: { value } }) => setClustering(distance, value)}
            options={linkageChoices}
            value={linkage}
          />
        </Field>
      </AdvancedSection>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  correlationSettings: settings?.correlation ?? {},
  coreSettings: settings?.core ?? {},
});
const mapDispatchToProps = {
  correlationSettingsChanged,
};

const MainContainer = connect(
  mapStateToProps,
  mapDispatchToProps
)(CorrelationSettings);
export { MainContainer as CorrelationSettings };
