import React from "react";
import styles from "./settings.module.scss";

/**
 * A collapsed group of settings that most users never need to change.
 * Closed by default; the browser keeps it open while the page stays mounted.
 */
const AdvancedSection = ({ title = "Advanced", children, defaultOpen = false }) => (
  <details className={styles.advanced} open={defaultOpen}>
    <summary>{title}</summary>
    <div className={styles.advancedBody}>{children}</div>
  </details>
);

export { AdvancedSection };
