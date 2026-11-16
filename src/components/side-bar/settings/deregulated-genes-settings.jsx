import React, { useEffect, useState } from 'react';
import { connect } from 'react-redux';
import {
  Field,
  Slider,
  CheckBox,
  Select,
  Input
} from '@oliasoft-open-source/react-ui-library';
import { deregulatedGenesSettingsChanged } from '../../../store/settings/deregulated-genes-settings';
import { DeregulatedGenesSettingsTypes } from './enums';
import { AdvancedSection } from './advanced-section';
import styles from './settings.module.scss';

/** "3" -> {value: 3, type: "number"}, "30%" -> {value: 30, type: "percentage"}; null when not a number. */
export const parseMinPerturbations = (text) => {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const percentage = trimmed.endsWith("%");
  const value = Number(percentage ? trimmed.slice(0, -1).trim() : trimmed);
  if (!Number.isFinite(value) || value < 0) return null;
  if (percentage) return { value: Math.min(value, 100), type: "percentage" };
  return { value: Math.round(value), type: "number" };
};

const formatMinPerturbations = (value, type) =>
  value === undefined || value === null || value === "" ? "" : type === "percentage" ? `${value}%` : String(value);

const DeregulatedGenesSettings = ({
  deregulatedGenesSettings,
  deregulatedGenesSettingsChanged,
}) => {
  const change = (settingName, newValue) => deregulatedGenesSettingsChanged({ settingName, newValue });
  const selectedCount = Array.isArray(deregulatedGenesSettings?.selectedDatasets)
    ? deregulatedGenesSettings.selectedDatasets.length
    : 0;

  // The text as typed; the store keeps the parsed value and its kind
  const storedMin = formatMinPerturbations(
    deregulatedGenesSettings?.minPerturbations,
    deregulatedGenesSettings?.minPerturbationsType
  );
  const [minText, setMinText] = useState(storedMin);
  useEffect(() => {
    setMinText((current) => {
      const parsed = parseMinPerturbations(current);
      const same = parsed
        && parsed.value === deregulatedGenesSettings?.minPerturbations
        && parsed.type === deregulatedGenesSettings?.minPerturbationsType;
      return same ? current : storedMin;
    });
  }, [storedMin, deregulatedGenesSettings?.minPerturbations, deregulatedGenesSettings?.minPerturbationsType]);
  const minInvalid = minText.trim() !== "" && parseMinPerturbations(minText) === null;

  const isUpstream = deregulatedGenesSettings?.directionMode === "upstream";

  return (
    <>
      <Field
        label='Question'
        labelLeft
        labelWidth="150px"
        helpText="Effects of these perturbations: the genes your perturbations change in common. Perturbations that change these genes: the list holds measured genes, and the table shows the perturbations that raise or lower them."
      >
        <Select
          value={deregulatedGenesSettings?.directionMode}
          options={[
            { label: "Effects of these perturbations", value: "downstream" },
            { label: "Perturbations that change these genes", value: "upstream" },
          ]}
          onChange={({ target: { value } }) => change(DeregulatedGenesSettingsTypes.DIRECTION_MODE, value)}
        />
      </Field>

      <Field
        label='Z threshold'
        labelLeft
        labelWidth="150px"
        helpText="Smallest |z| for a change to count, on the scale of K562 genome-wide; it is scaled per dataset to the spread of that dataset's profiles (z scaled per dataset)."
      >
        <div className={styles.inputRange}>
          <Slider
            label={Number(deregulatedGenesSettings?.zScoreThreshold ?? 0).toFixed(2)}
            max={100}
            min={0}
            value={(deregulatedGenesSettings?.zScoreThreshold ?? 0) * 20}
            onChange={({ target: { value } }) => change(DeregulatedGenesSettingsTypes.Z_SCORE_THRESHOLD, value / 20)}
          />
        </div>
      </Field>

      <Field
        label='Min perturbations'
        labelLeft
        labelWidth="150px"
        helpText={
          isUpstream
            ? 'In how many of the listed genes a perturbation must show the change: a number ("3") or a share of the list ("30%").'
            : 'In how many of the listed perturbations a gene must change: a number ("3") or a share of the list ("30%").'
        }
      >
        <Input
          value={minText}
          error={minInvalid ? 'Enter a number such as 3 or a percentage such as 30%' : undefined}
          onChange={({ target: { value } }) => {
            setMinText(value);
            const parsed = parseMinPerturbations(value);
            if (!parsed) return;
            change(DeregulatedGenesSettingsTypes.MIN_PERTURBATIONS, parsed.value);
            change(DeregulatedGenesSettingsTypes.MIN_PERTURBATIONS_TYPE, parsed.type);
          }}
        />
      </Field>

      {selectedCount > 1 && (
        <Field
          label='Min datasets'
          labelLeft
          labelWidth="150px"
          helpText={`In how many of the ${selectedCount} selected datasets a gene must pass (empty: all of them).`}
        >
          <Input
            type="number"
            min={1}
            max={selectedCount}
            value={deregulatedGenesSettings?.minDatasets ?? ""}
            onChange={({ target: { value } }) => {
              const parsed = parseInt(value, 10);
              change(
                DeregulatedGenesSettingsTypes.MIN_DATASETS,
                Number.isFinite(parsed) ? Math.max(1, Math.min(parsed, selectedCount)) : ""
              );
            }}
          />
        </Field>
      )}

      <AdvancedSection>
        <Field
          label='Top N genes'
          labelLeft
          labelWidth="150px"
          helpText="How many of the strongest up- and down-changes of each perturbation (or gene, for the second question) are considered."
        >
          <Input
            type="number"
            min={1}
            max={2000}
            value={deregulatedGenesSettings?.topNGenes ?? ""}
            onChange={({ target: { value } }) => {
              const parsed = parseInt(value, 10);
              change(DeregulatedGenesSettingsTypes.TOP_N_GENES, Number.isFinite(parsed) && parsed > 0 ? parsed : "");
            }}
          />
        </Field>

        <Field helpText="Leave out genes that go up under some perturbations and down under others.">
          <CheckBox
            label="Require same direction"
            onChange={({ target: { checked } }) => change(DeregulatedGenesSettingsTypes.REQUIRE_SAME_DIRECTION, checked)}
            checked={deregulatedGenesSettings?.requireSameDirection}
          />
        </Field>

        <Field
          helpText="Hides rows with broad effects in the shown dataset(s): measured genes that most perturbations move (first question), or perturbations that change far more genes than most (second question). Computed per dataset; a row is hidden when it is broad in any dataset shown."
        >
          <CheckBox
            label="Hide broad-effect genes and perturbations"
            checked={!!deregulatedGenesSettings?.filterBlacklistEnabled}
            onChange={({ target: { checked } }) => change(DeregulatedGenesSettingsTypes.FILTER_BLACKLIST_ENABLED, checked)}
          />
        </Field>
      </AdvancedSection>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  deregulatedGenesSettings: settings?.deregulatedGenes ?? {}
});

const mapDispatchToProps = {
  deregulatedGenesSettingsChanged,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(DeregulatedGenesSettings);
export { MainContainer as DeregulatedGenesSettings };
