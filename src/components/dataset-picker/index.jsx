import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "./dataset-picker.module.scss";

const cx = (...names) => names.filter(Boolean).join(" ");

/** Options grouped by `group`, in the order the groups first appear; one unnamed group when none has one. */
const grouped = (options) => {
  const groups = [];
  const byName = new Map();
  options.forEach((option) => {
    const name = option.group || "";
    if (!byName.has(name)) {
      byName.set(name, []);
      groups.push(name);
    }
    byName.get(name).push(option);
  });
  return groups.map((name) => ({ name, options: byName.get(name) }));
};

/**
 * One dataset out of many, as a drop-down list instead of a row of chips.
 *   options   [{ id, name, group?, title?, disabled? }]; `group` makes option groups
 *   value     id of the chosen dataset ("" for none: `placeholder` is shown, and can be chosen to clear)
 *   onChange  (id) => ...
 *   label     text before the list (also its accessible name)
 */
export const DatasetSelect = ({ options = [], value = "", onChange, label = "Dataset", placeholder, testId, className }) => {
  const id = useId();
  const groups = grouped(options);
  const option = (entry) => (
    <option key={entry.id} value={entry.id} disabled={entry.disabled} title={entry.title}>
      {entry.name || entry.id}
    </option>
  );
  return (
    <span className={cx(styles.single, className)} data-testid={testId}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}
      <select id={id} className={styles.select} value={value} onChange={(event) => onChange(event.target.value)}>
        {placeholder !== undefined && (
          <option value="">{placeholder}</option>
        )}
        {groups.map((group) =>
          group.name ? (
            <optgroup key={group.name} label={group.name}>
              {group.options.map(option)}
            </optgroup>
          ) : (
            group.options.map(option)
          )
        )}
      </select>
      <span className={styles.count}>{options.length > 1 ? `${options.length} datasets` : ""}</span>
    </span>
  );
};

/** "All 24 datasets", "K562 Essential", "3 of 24 datasets". */
const summaryText = (options, chosen, noun) => {
  if (options.length === 0) return `No ${noun}`;
  if (chosen.length === 0) return `No ${noun} chosen`;
  if (chosen.length === options.length) return `All ${options.length} ${noun}`;
  if (chosen.length === 1) {
    const only = options.find((option) => option.id === chosen[0]);
    return only?.name || chosen[0];
  }
  return `${chosen.length} of ${options.length} ${noun}`;
};

/**
 * Several datasets out of many: a button that says how many are ticked and
 * opens a searchable list with check boxes, All and None.
 *   options   [{ id, name, group?, detail?, title? }]; `detail` is shown in grey after the name
 *   value     ids of the ticked datasets
 *   onChange  (ids) => ..., in the order of `options`
 *   footer    optional element at the end of the list (e.g. a switch that offers more datasets)
 */
export const DatasetMultiSelect = ({ options = [], value = [], onChange, label = "Datasets", noun = "datasets", testId, footer, className }) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const root = useRef(null);
  const search = useRef(null);
  const listId = useId();
  const chosen = useMemo(() => new Set(value), [value]);
  const chosenIds = options.filter((option) => chosen.has(option.id)).map((option) => option.id);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (root.current && !root.current.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        root.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    search.current?.focus();
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const words = filter.trim().toLowerCase();
  const visible = words
    ? options.filter((option) => `${option.name} ${option.id} ${option.detail || ""} ${option.group || ""}`.toLowerCase().includes(words))
    : options;
  const emit = (ids) => onChange(options.filter((option) => ids.has(option.id)).map((option) => option.id));
  const toggle = (id) => {
    const next = new Set(chosenIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    emit(next);
  };
  // All / None act on the datasets the filter shows
  const setVisible = (on) => {
    const next = new Set(chosenIds);
    visible.forEach((option) => (on ? next.add(option.id) : next.delete(option.id)));
    emit(next);
  };

  return (
    <div className={cx(styles.multi, className)} ref={root} data-testid={testId}>
      <button
        type="button"
        className={cx(styles.trigger, open && styles.triggerOpen)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((was) => !was)}
      >
        {label && <span className={styles.triggerLabel}>{label}:</span>}
        <span className={styles.triggerValue}>{summaryText(options, chosenIds, noun)}</span>
        <span className={styles.caret} aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className={styles.popover} id={listId} role="group" aria-label={label}>
          <div className={styles.popoverHead}>
            <input
              ref={search}
              type="search"
              className={styles.search}
              placeholder={`Filter ${noun}…`}
              aria-label={`Filter ${noun}`}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            <button type="button" className={styles.small} onClick={() => setVisible(true)}>
              All
            </button>
            <button type="button" className={styles.small} onClick={() => setVisible(false)}>
              None
            </button>
          </div>
          <div className={styles.list}>
            {visible.length === 0 && <div className={styles.empty}>No dataset matches “{filter}”.</div>}
            {grouped(visible).map((group) => (
              <div key={group.name || "all"} className={styles.group}>
                {group.name && <div className={styles.groupName}>{group.name}</div>}
                {group.options.map((option) => (
                  <label key={option.id} className={styles.item} title={option.title || option.name}>
                    <input type="checkbox" checked={chosen.has(option.id)} onChange={() => toggle(option.id)} />
                    <span className={styles.itemName}>{option.name || option.id}</span>
                    {option.detail && <span className={styles.itemDetail}>{option.detail}</span>}
                  </label>
                ))}
              </div>
            ))}
          </div>
          <div className={styles.popoverFoot}>
            <span>
              {chosenIds.length} of {options.length} ticked
            </span>
            {footer}
            <button type="button" className={styles.small} onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
