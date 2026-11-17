import React from 'react';
import {connect} from 'react-redux';
import { Field, CheckBox, TextArea } from '@oliasoft-open-source/react-ui-library';
import { genesignatureSettingsChanged } from '../../../store/settings/gene-signature-settings';
import { GeneSignatureSettingsTypes } from './enums';
import { AdvancedSection } from './advanced-section';

const GeneSignatureSettings = ({
  genesignatureSettings,
  genesignatureSettingsChanged,
}) => {

  return (
    <>
      <Field label='Highlight Perturbations' labelLeft labelWidth="130px" helpText="Perturbations to label in the chart (the signature genes are always labelled).">
        <TextArea
          placeholder='Please enter the perturbation list separated by comma, new line, space, or semicolon.'
          tooltip='Please enter the perturbation gene symbols separated by comma, new line, space, or semicolon.'
          rows={6}
          resize='vertical'
          value={genesignatureSettings?.genesTolabel}
          onChange={({ target: { value } }) => genesignatureSettingsChanged({
            settingName: GeneSignatureSettingsTypes.GENES_TO_LABEL,
            newValue: value
          })}
        />
      </Field>

      <AdvancedSection>
        <Field helpText="Perturbations that change far more genes than most move almost every signature. Hides them (and, in the multi-dataset Similar Genes table, measured genes that most perturbations move). Computed per dataset; with several datasets a row is hidden when it is broad in any of them.">
          <CheckBox
            label="Hide broad-effect perturbations and genes"
            onChange={({ target: { checked } }) => genesignatureSettingsChanged({
              settingName: GeneSignatureSettingsTypes.FILTER,
              newValue: checked
            })}
            checked={genesignatureSettings?.filter}/>
        </Field>

      </AdvancedSection>
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  genesignatureSettings: settings?.genesignature ?? {}
});
const mapDispatchToProps = {
  genesignatureSettingsChanged,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(GeneSignatureSettings);
export { MainContainer as GeneSignatureSettings };
