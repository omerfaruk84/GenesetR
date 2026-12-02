import React, { useEffect, useState } from "react";
import { connect } from "react-redux";
import { Button, Divider, Field, Input, Select, Slider, Toggle } from "@oliasoft-open-source/react-ui-library";
import {
  NETWORK_SIZES,
  SIZE_KEYS,
  geneRegulationCoreSettingsChanged,
} from "../../../store/settings/gene-regulation-core-settings";
import {
  addExperiment,
  geneRegulationEnhancedSettingsChanged,
  removeExperiment,
  updateExperimentWeight,
} from "../../../store/settings/gene-regulation-enhanced-settings";
import { GeneRegulationSettingsTypes as T } from "./enums";
import { AdvancedSection } from "./advanced-section";
import styles from "./settings.module.scss";
import own from "./gene-regulation-settings.module.scss";
import { get } from "../../../store/safeIdb";
import { fetchWholeGenomeDatasets, updateGeneLists } from "../../../store/api";
import { runCalculation } from "../../../store/results";
import { ROUTES } from "../../../common/routes";

/**
 * Sidebar of the gene regulation network pages. mode="single" (/gene-regulation)
 * uses the dataset of the dataset selector above it; mode="multi"
 * (/gene-regulation-enhanced) has its own list of datasets and weights.
 * The first group of settings is used when the network is built (Run), the
 * "Show" group changes the network on screen at once.
 */

const SIZE_OPTIONS = [
  ...Object.entries(NETWORK_SIZES).map(([value, size]) => ({
    value,
    label: `${size.label} (up to ${size.maxNodes} genes)`,
  })),
  { value: "custom", label: "Custom (Advanced)" },
];

const COMBINE_OPTIONS = [
  { label: "Weighted mean", value: "weighted_mean" },
  { label: "Median", value: "median" },
];

const NODE_STYLE_OPTIONS = [
  { label: "By number of links", value: "category" },
  { label: "By degree (larger range)", value: "degree" },
  { label: "By knock-down strength", value: "knockdown" },
  { label: "By number of neighbours", value: "neighbourCount" },
];

const RAW_FIELDS = [
  { key: "topkUpstream", label: "Upstream perturbations per direction" },
  { key: "topkDownstream", label: "Downstream genes per direction" },
  { key: "corrTopk", label: "Correlated perturbations per direction" },
  { key: "secondTopk", label: "Links among neighbours per source" },
  { key: "maxNodes", label: "Maximum genes" },
  { key: "maxEdges", label: "Maximum links among neighbours" },
];

/** Gene symbols of the datasets (perturbed and measured), without guide suffixes and controls. */
const useGeneOptions = (datasetIds) => {
  const [options, setOptions] = useState([]);
  const key = datasetIds.join(",");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const genes = new Set();
      for (const id of datasetIds) {
        try {
          await updateGeneLists(id);
          for (const kind of ["perturb", "genes"]) {
            const values = await get(`geneList_${id}_${kind}`);
            if (values && values.size > 0) values.forEach((item) => genes.add(String(item).split("_")[0]));
          }
        } catch (error) {
          // a dataset without gene lists adds nothing
        }
      }
      genes.delete("");
      if (cancelled) return;
      setOptions(
        Array.from(genes)
          .filter((g) => !g.toUpperCase().startsWith("NON-"))
          .sort((a, b) => a.localeCompare(b))
          .map((g) => ({ label: g, value: g }))
      );
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return options;
};

const RunHint = ({ children }) => <div className={own.runHint}>{children}</div>;

const RegulationSettings = ({
  mode,
  settings,
  coreSettings,
  changeSetting,
  addExperiment,
  removeExperiment,
  updateExperimentWeight,
  runCalculation,
}) => {
  const route = mode === "single" ? ROUTES.GENE_REGULATION : ROUTES.GENE_REGULATION_ENHANCED;
  const set = (settingName, newValue) => changeSetting({ settingName, newValue });
  const experiments = mode === "single" ? [coreSettings?.cellLine?.id || "K562gwps"] : settings.selectedExperiments || [];
  const geneOptions = useGeneOptions(experiments);

  const [available, setAvailable] = useState([]);
  useEffect(() => {
    if (mode === "single") return undefined;
    let cancelled = false;
    fetchWholeGenomeDatasets().then((list) => {
      // derived datasets repeat the others, drug screens have no gene perturbations
      if (!cancelled) setAvailable((list || []).filter((d) => !d.derived && d.perturbationKind !== "drug"));
    });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const datasetLabel = (id) => available.find((d) => d.id === id)?.name || id;
  const several = mode === "multi" && experiments.length >= 2;
  const sizeValues = NETWORK_SIZES[settings.networkSize];

  return (
    <>
      <Divider align="left">Network (applied when you run)</Divider>
      <Field label="Gene" helpText="The gene whose network is built. Picking a gene builds its network at once.">
        <Select
          onChange={({ target: { value } }) => {
            set(T.SELECTED_GENE, value);
            runCalculation(route);
          }}
          options={geneOptions}
          value={settings.selectedGene}
          searchable
          // a gene typed or sent from another page may not be in the list yet: not a warning
          checkNonExistentValues={false}
        />
      </Field>

      {mode === "multi" && (
        <Field label="Datasets" helpText="The network combines the effects measured in these datasets.">
          {experiments.map((id) => (
            <div key={id} className={own.row}>
              <span>{datasetLabel(id)}</span>
              <Button
                small
                basic
                label="Remove"
                onClick={() => removeExperiment({ experimentId: id })}
                disabled={experiments.length <= 1}
              />
            </div>
          ))}
          <Select
            onChange={({ target: { value } }) => value && addExperiment({ experimentId: value, weight: 1 })}
            options={[
              { label: "Add a dataset…", value: "" },
              ...available.filter((d) => !experiments.includes(d.id)).map((d) => ({ label: d.name, value: d.id })),
            ]}
            value=""
          />
        </Field>
      )}

      <Field
        label="Effect threshold |z|"
        helpText="An expression effect counts when |z| is above this value (upstream, downstream and links among neighbours). z-scores are put on the scale of K562 Whole Genome first, so the threshold means the same strength of effect in datasets whose profiles spread wider (e.g. NormanK562a, H1hESC)."
      >
        <div className={styles.inputRange}>
          <Slider
            label={settings.zFilter}
            min={0.5}
            max={5}
            step={0.25}
            value={settings.zFilter}
            onChange={({ target: { value } }) => set(T.Z_FILTER, value)}
          />
        </div>
      </Field>

      <Field
        label="Network size"
        helpText="How many neighbours and links are kept: the strongest ones in each direction."
      >
        <Select
          onChange={({ target: { value } }) => {
            if (value === "custom") {
              // start the custom values from the size shown so far
              if (sizeValues) SIZE_KEYS.forEach((key) => set(key, sizeValues[key]));
            }
            set(T.NETWORK_SIZE, value);
          }}
          options={SIZE_OPTIONS}
          value={settings.networkSize}
        />
      </Field>
      <RunHint>Changes above take effect when you run the analysis.</RunHint>

      <Divider align="left">Show (applied at once)</Divider>
      <div className={styles.edgeArea}>
        <Field label="Upstream" labelLeft labelWidth="190px" helpText="Perturbations that lower or raise the gene.">
          <Toggle checked={settings.showUpstream} onChange={({ target: { checked } }) => set(T.SHOW_UPSTREAM, checked)} />
        </Field>
        <Field label="Downstream" labelLeft labelWidth="190px" helpText="Genes lowered or raised by the gene's perturbation.">
          <Toggle checked={settings.showDownstream} onChange={({ target: { checked } }) => set(T.SHOW_DOWNSTREAM, checked)} />
        </Field>
        <Field label="Correlated perturbations" labelLeft labelWidth="190px" helpText="Perturbations whose profile resembles or mirrors the gene's.">
          <Toggle checked={settings.showCorrelated} onChange={({ target: { checked } }) => set(T.SHOW_CORRELATED, checked)} />
        </Field>
        <Field
          label="Links among neighbours"
          labelLeft
          labelWidth="190px"
          helpText="Effects and correlations between the neighbours. Hiding a group above hides its links here too."
        >
          <Toggle checked={settings.showSecondOrder} onChange={({ target: { checked } }) => set(T.SHOW_SECOND_ORDER, checked)} />
        </Field>
        <Field label="Simplified view" labelLeft labelWidth="190px" helpText="Only the links of the gene itself.">
          <Toggle checked={settings.simplifiedView} onChange={({ target: { checked } }) => set(T.SIMPLIFIED_VIEW, checked)} />
        </Field>
      </div>

      <AdvancedSection>
        <Divider align="left">Applied when you run</Divider>
        <Field
          label="Correlation threshold |r|"
          helpText="A correlation between two perturbation profiles counts above this value. Genome-wide profiles rarely exceed r = 0.3."
        >
          <div className={styles.inputRange}>
            <Slider
              label={settings.corrFilter}
              min={0.05}
              max={0.6}
              step={0.05}
              value={settings.corrFilter}
              onChange={({ target: { value } }) => set(T.CORR_FILTER, value)}
            />
          </div>
        </Field>

        {several && (
          <>
            <Field label="Combine datasets" helpText="How the effects of the datasets are combined; missing values are left out.">
              <Select
                onChange={({ target: { value } }) => set(T.COMBINE_METHOD, value)}
                options={COMBINE_OPTIONS}
                value={settings.combineMethod === "median" ? "median" : "weighted_mean"}
              />
            </Field>
            {settings.combineMethod !== "median" && (
              <Field label="Dataset weights" helpText="Blank or invalid weights count as 1.">
                {experiments.map((id, index) => (
                  <div key={id} className={own.row}>
                    <span>{datasetLabel(id)}</span>
                    <Input
                      type="number"
                      min="0.1"
                      max="100"
                      step="0.1"
                      width="80px"
                      value={settings.experimentWeights?.[index] ?? 1}
                      onChange={({ target: { value } }) => updateExperimentWeight({ experimentId: id, weight: value })}
                    />
                  </div>
                ))}
              </Field>
            )}
          </>
        )}

        <Field label="Network size in numbers" helpText="Editing a value switches the network size to Custom.">
          {RAW_FIELDS.map(({ key, label }) => (
            <div key={key} className={own.row}>
              <span>{label}</span>
              <Input
                type="number"
                min="0"
                step="1"
                width="80px"
                value={sizeValues ? sizeValues[key] : settings[key]}
                onChange={({ target: { value } }) => {
                  if (sizeValues) SIZE_KEYS.forEach((k) => k !== key && set(k, sizeValues[k]));
                  set(key, value === "" ? "" : Number(value));
                  set(T.NETWORK_SIZE, "custom");
                }}
              />
            </div>
          ))}
        </Field>

        <Divider align="left">Applied at once</Divider>
        <Field
          label="Hide broad-effect genes and perturbations"
          labelLeft
          labelWidth="190px"
          helpText="Perturbations that change a large part of the transcriptome, and genes that respond to most perturbations, in the dataset(s). The gene of interest is never hidden."
        >
          <Toggle checked={settings.hideNonspecific} onChange={({ target: { checked } }) => set(T.HIDE_NONSPECIFIC, checked)} />
        </Field>
        <Field label="Minimum neighbours" helpText="Hide genes linked to fewer distinct genes than this (the gene of interest stays).">
          <div className={styles.inputRange}>
            <Slider
              label={settings.minNeighbours}
              min={1}
              max={10}
              step={1}
              value={settings.minNeighbours}
              onChange={({ target: { value } }) => set(T.MIN_NEIGHBOURS, value)}
            />
          </div>
        </Field>
        <Field label="Node size">
          <Select
            onChange={({ target: { value } }) => set(T.NODE_STYLE, value)}
            options={NODE_STYLE_OPTIONS}
            value={settings.nodeStyle}
          />
        </Field>
      </AdvancedSection>
    </>
  );
};

const actions = { addExperiment, removeExperiment, updateExperimentWeight, runCalculation };

const GeneRegulationSettings = connect(
  ({ settings }) => ({ mode: "single", settings: settings?.geneRegulationCore ?? {}, coreSettings: settings?.core ?? {} }),
  { ...actions, changeSetting: geneRegulationCoreSettingsChanged }
)(RegulationSettings);

const GeneRegulationEnhancedSettings = connect(
  ({ settings }) => ({ mode: "multi", settings: settings?.geneRegulationEnhanced ?? {}, coreSettings: settings?.core ?? {} }),
  { ...actions, changeSetting: geneRegulationEnhancedSettingsChanged }
)(RegulationSettings);

export { GeneRegulationSettings, GeneRegulationEnhancedSettings };
