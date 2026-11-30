import React from "react";
import { connect } from "react-redux";
import { Field, Select, Slider } from "@oliasoft-open-source/react-ui-library";
import { genelistcompareSettingsChanged } from "../../../store/settings/genelist-compare-settings";
import { GenelistCompareSettingsTypes } from "./enums";
import styles from "./settings.module.scss";
import { AdvancedSection } from "./advanced-section";

const DEFAULT_WIDTH_RATIOS = [0.23, 0.4];

/**
 * Figure appearance of the gene list comparison page. The lists themselves,
 * the plot type and the set mode are chosen on the page.
 */
const GenelistCompareSettings = ({ genelistcompareSettings: rawSettings, genelistcompareSettingsChanged }) => {
  const widthRatios =
    Array.isArray(rawSettings?.widthRatios) && rawSettings.widthRatios.length === 2 ? rawSettings.widthRatios : DEFAULT_WIDTH_RATIOS;
  const genelistcompareSettings = { ...rawSettings, widthRatios };
  return (
    <>
      <div style={{ fontSize: 12.5, color: "var(--gs-muted)", margin: "4px 0 12px", lineHeight: 1.45 }}>
        Choose and manage the lists on the page. These settings change how the UpSet plot and Venn diagram look and
        are exported.
      </div>
      <Field //MINIMUM SET NUMBER
        label="Smallest combination shown"
        labelLeft
        labelWidth={150}
        helpText="UpSet columns with fewer genes than this are hidden."
      >
        <div className={styles.inputRange}>
          <Slider
            label={genelistcompareSettings?.minsetmember}
            max={50}
            min={1}
            value={genelistcompareSettings?.minsetmember}
            onChange={({ target: { value } }) =>
              genelistcompareSettingsChanged({
                settingName: GenelistCompareSettingsTypes.MINSETMEMBER,
                newValue: value,
              })
            }
          />
        </div>
      </Field>

      <Field
        label="Colours"
        labelLeft
        labelWidth={150}
        helpText="Colourful gives every list its own colour; plain draws all in one colour. Both follow the light/dark theme."
      >
        <Select
          small
          onChange={({ target: { value } }) =>
            genelistcompareSettingsChanged({
              settingName: GenelistCompareSettingsTypes.THEME,
              newValue: value,
            })
          }
          options={[
            { label: "Colourful", value: "Colorful" },
            { label: "Plain", value: "Light" },
          ]}
          value={genelistcompareSettings?.theme === "Colorful" ? "Colorful" : "Light"}
        />
      </Field>

      <AdvancedSection title="Text size">
      <Field //chartfontsize
        label="Chart font size"
        labelLeft
        labelWidth={150}
        helpText="Text size of the UpSet plot."
      >
        <div className={styles.inputRange}>
          <Slider
            label={genelistcompareSettings?.chartfontsize}
            max={30}
            min={5}
            value={genelistcompareSettings?.chartfontsize}
            onChange={({ target: { value } }) =>
              genelistcompareSettingsChanged({
                settingName: GenelistCompareSettingsTypes.CHARTFONTSIZE,
                newValue: value,
              })
            }
          />
        </div>
      </Field>
      <Field //venndiagramfontsize
        label="Venn diagram font size"
        labelLeft
        labelWidth={150}
        helpText="Set font size for Venn diagram text"
      >
        <div className={styles.inputRange}>
          <Slider
            label={genelistcompareSettings?.venndiagramfontsize}
            max={40}
            min={5}
            value={genelistcompareSettings?.venndiagramfontsize}
            onChange={({ target: { value } }) =>
              genelistcompareSettingsChanged({
                settingName: GenelistCompareSettingsTypes.VENNDIAGRAMFONTSIZE,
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
  genelistcompareSettings: settings?.genelistcompare ?? {},
});
const mapDispatchToProps = {
  genelistcompareSettingsChanged,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(GenelistCompareSettings);
export { MainContainer as GenelistCompareSettings };
