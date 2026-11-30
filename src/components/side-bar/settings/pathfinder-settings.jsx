import React from 'react';
import { connect } from 'react-redux';
import { Field, Slider, CheckBox, Toggle, Select, Divider } from '@oliasoft-open-source/react-ui-library';
import { PathFinderSettingsTypes } from './enums';
import { pathfinderSettingsChanged } from '../../../store/settings/pathfinder-settings';
import { AdvancedSection } from './advanced-section';
import styles from './settings.module.scss';

const layoutOptions = [
  { label: 'Hierarchical', value: 'none' },
  { label: 'Force', value: 'force' },
  { label: 'Circular', value: 'circular' },
];

const depthOptions = [
  { label: '1 - direct effects', value: 1 },
  { label: '2 - through one intermediate gene', value: 2 },
];

const truthy = (value) => value === true || String(value).toLowerCase() === 'true';

const PathFinderSettings = ({
  pathfinderSettings,
  pathfinderSettingsChanged,
}) => {
  const change = (settingName) => (newValue) => pathfinderSettingsChanged({ settingName, newValue });
  const cutoff = Number(pathfinderSettings?.cutoff) || 3;

  return (
    <>
      <Field
        label='Z cutoff'
        labelLeft
        labelWidth="130px"
        helpText="Minimum |z| of a knock-down effect for a link. The values are z-scores against control cells, so 3 (default) keeps clear effects; lower values add weaker, noisier links."
      >
        <div className={styles.inputRange}>
          <Slider
            label={cutoff}
            min={2}
            max={20}
            value={Math.round(cutoff * 2)}
            onChange={({ target: { value } }) => change(PathFinderSettingsTypes.CUTOFF)(value / 2)}
          />
        </div>
      </Field>

      <Field
        label='Depth'
        labelLeft
        labelWidth="130px"
        helpText="1: links from a perturbed gene of your first list straight to genes of your lists. 2: also paths through one intermediate gene that the knock-down lowers (the 50 strongest per perturbation are followed)."
      >
        <Select
          options={depthOptions}
          value={Number(pathfinderSettings?.depth) === 2 ? 2 : 1}
          onChange={({ target: { value } }) => change(PathFinderSettingsTypes.DEPTH)(Number(value) === 2 ? 2 : 1)}
        />
      </Field>

      <Field helpText="Adds BioGRID interactions (physical and genetic) between the genes of the network.">
        <CheckBox
          onChange={({ target: { checked } }) => change(PathFinderSettingsTypes.CHECK_BIOGRID)(checked)}
          checked={truthy(pathfinderSettings?.BioGridData)}
          label='Include BioGRID'
        />
      </Field>

      <Divider>Display</Divider>

      <Field helpText="Hides intermediate genes whose knock-down changes a large part of the transcriptome, or that respond to most knock-downs, in this dataset (top 5 %). Genes of your lists are never hidden.">
        <Toggle
          label="Hide broad-effect intermediates"
          onChange={({ target: { checked } }) => change('hideNonspecific')(checked)}
          checked={!!pathfinderSettings?.hideNonspecific}
        />
      </Field>

      <Field label='Layout' labelLeft labelWidth="130px" helpText="Hierarchical is used for networks of up to 30 genes; larger ones are drawn in a circle.">
        <Select
          onChange={({ target: { value } }) => change(PathFinderSettingsTypes.LAYOUT)(value)}
          options={layoutOptions}
          value={pathfinderSettings?.layout}
        />
      </Field>

      <Field label='Maximum nodes' labelLeft labelWidth="130px" helpText="Larger networks show only the genes with the most links.">
        <div className={styles.inputRange}>
          <Slider
            label={pathfinderSettings?.maxNodes || 1000}
            max={2000}
            min={100}
            value={pathfinderSettings?.maxNodes || 1000}
            onChange={({ target: { value } }) => change(PathFinderSettingsTypes.MAX_NODES)(value)}
          />
        </div>
      </Field>

      <AdvancedSection title="Advanced display">
        <Field label='Minimum neighbours' labelLeft labelWidth="130px" helpText="Hides genes with this many links or fewer (genes of your lists included).">
          <div className={styles.inputRange}>
            <Slider
              label={pathfinderSettings?.minNeighbourCount ?? 0}
              max={20}
              min={0}
              value={pathfinderSettings?.minNeighbourCount ?? 0}
              onChange={({ target: { value } }) => change(PathFinderSettingsTypes.MIN_NEIGHBOUR_COUNT)(value)}
            />
          </div>
        </Field>

        <Field label='Labels to show' labelLeft labelWidth="130px" helpText="Labels are shown for genes with more links than this (0: all).">
          <div className={styles.inputRange}>
            <Slider
              label={pathfinderSettings?.showLabels ?? 0}
              max={20}
              min={0}
              value={pathfinderSettings?.showLabels ?? 0}
              onChange={({ target: { value } }) => change(PathFinderSettingsTypes.SHOW_LABELS)(value)}
            />
          </div>
        </Field>

        <Field label='Repulsion' labelLeft labelWidth="130px" helpText="Force layout only: larger values push the genes further apart.">
          <div className={styles.inputRange}>
            <Slider
              label={pathfinderSettings?.repulsion}
              max={1000}
              min={50}
              value={pathfinderSettings?.repulsion}
              onChange={({ target: { value } }) => change(PathFinderSettingsTypes.REPULSION)(value)}
            />
          </div>
        </Field>

        <Field label='Maximum node size' labelLeft labelWidth="130px" helpText="Node size grows with the number of links up to this size.">
          <div className={styles.inputRange}>
            <Slider
              label={pathfinderSettings?.maxNodeSize}
              max={60}
              min={10}
              value={pathfinderSettings?.maxNodeSize}
              onChange={({ target: { value } }) => change(PathFinderSettingsTypes.MAX_NODE_SIZE)(value)}
            />
          </div>
        </Field>
      </AdvancedSection>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  pathfinderSettings: settings?.pathfinder ?? {},
});

const mapDispatchToProps = {
  pathfinderSettingsChanged,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(PathFinderSettings);

export { MainContainer as PathFinderSettings };
