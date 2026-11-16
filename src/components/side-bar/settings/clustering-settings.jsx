import React from 'react';
import { connect } from 'react-redux';
import { Field, Select, Spacer, Slider } from '@oliasoft-open-source/react-ui-library';
import { AdvancedSection } from './advanced-section';
import { ClusteringSettingsTypes } from './enums';
import { clusteringSettingsChanged } from '../../../store/settings/clustering-settings';
import styles from './settings.module.scss';

const ClusteringSettings = ({
  clusteringSettings,
  clusteringSettingsChanged,
}) => {
  const clusteringMetricOptions = [
    {
      label: 'Euclidean',
      value: 'euclidean',
    },
    {
      label: 'Manhattan',
      value: 'manhattan',
    },
  ];
  const clusteringMethodOptions = [
    {
      label: 'EOM',
      value: 'eom',
    },
    {
      label: 'LEAF',
      value: 'leaf',
    }
  ];

  return (
    <>
      <Spacer height={10} />
      <Field labelLeft labelWidth="130px" label='Minimum Cluster Size'
      helpText="The smallest group reported as a cluster; smaller groups are merged into their nearest cluster or marked as noise.">
        <div className={styles.inputRange}>          
          <Slider
            label={clusteringSettings?.minimumClusterSize}
            max={200}
            min={3}
            value={clusteringSettings?.minimumClusterSize}
            onChange={({ target: { value } }) => clusteringSettingsChanged({
              settingName: ClusteringSettingsTypes.MINIMUM_CLUSTER_SIZE,
              newValue: value
            })}
          />
        </div>
      </Field>
      <AdvancedSection>
      <Field labelLeft labelWidth="130px" label='Minimum Number Of Samples' helpText="The minimum number of neighbours to a core point. The higher this value is, the more points are going to be discarded as noise/outliers. So increasing this value will increase the size of the clusters, but it does so by discarding small clusters as outliers. If the value is set to 0, HDBScan will try to detect the optimal value, automatically.">
        <div className={styles.inputRange}>        
          <Slider
            label={clusteringSettings?.minimumSamples}
            max={100}
            min={0}
            value={clusteringSettings?.minimumSamples}
            onChange={({ target: { value } }) => clusteringSettingsChanged({
              settingName: ClusteringSettingsTypes.MINIMUM_SAMPLES,
              newValue: value
            })}
          />
 
        </div>
      </Field>
      <Field labelLeft  labelWidth="130px" label='Clustering Metric' helpText="Distance metric used for clustering. Euclidean works well for most data, Manhattan is robust to outliers.">
        <Select
          onChange={({ target: { value } }) => clusteringSettingsChanged({
            settingName: ClusteringSettingsTypes.CLUSTERING_METRIC,
            newValue: value
          })}
          options={clusteringMetricOptions}
          value={clusteringSettings?.clusteringMetric}
        />
      </Field>
      <Field labelLeft labelWidth="130px" label='Clustering Method' helpText="Cluster selection method. EOM (Excess of Mass) is more stable, LEAF allows for more fine-grained cluster extraction.">
        <Select
          onChange={({ target: { value } }) => clusteringSettingsChanged({
            settingName: ClusteringSettingsTypes.CLUSTERING_METHOD,
            newValue: value
          })}
          options={clusteringMethodOptions}
          value={clusteringSettings?.clusteringMethod}
        />
      </Field>
      
      <Field labelLeft labelWidth="130px" label='Cluster Selection Epsilon' helpText="Distance threshold for merging clusters. Higher values result in fewer, larger clusters. Set to 0 for automatic selection.">
        <div className={styles.inputRange}>          
          <Slider
            label={Number(clusteringSettings?.clusterSelectionEpsilon || 0).toFixed(2)}
            max={100}
            min={0}
            value={Math.round((Number(clusteringSettings?.clusterSelectionEpsilon) || 0) * 100)}
            onChange={({ target: { value } }) => clusteringSettingsChanged({
              settingName: ClusteringSettingsTypes.CLUSTER_SELECTION_EPSILON,
              // Slider works in hundredths: 0 (automatic) .. 1.00
              newValue: Number(value) / 100
            })}
          />
        </div>
      </Field>
      </AdvancedSection>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  clusteringSettings: settings?.clustering
});

const mapDispatchToProps = {
  clusteringSettingsChanged
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(ClusteringSettings);

export { MainContainer as ClusteringSettings };
