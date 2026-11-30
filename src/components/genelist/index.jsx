import React from "react";
import { connect, useSelector } from "react-redux";
//import { connect } from 'react-redux';

import {
  Heading,
  Card,
  Field,
  toast,
  Flex,
  Text,
  Popover,
  Input,
  Spacer,
  Select,
  TextArea,
  Button,
  Row,
  CheckBox,
  Divider,
} from "@oliasoft-open-source/react-ui-library";
import styles from "./main-view.module.scss";
import { FaTrash, FaSave, FaTimesCircle, FaPlusSquare } from "react-icons/fa";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { get, set, del } from "../../store/safeIdb";
import GeneSymbolValidatorMessage from "../GeneSelectionBox/GeneSymbolValidatorMessage";
import { debounce } from "lodash";
import { coreSettingsChanged } from "../../store/settings/core-settings";
import GeneSignatureSearchPopup from "../genesigndb/genesignaturedb";
import { checkGenes } from "./helper";
import {
  normalizeListText,
  normalizeSignatureText,
  pickRandom,
  replaceEntries,
  toModeText,
} from "./text";
import { notifyWorkspaceChanged } from "../../utils/workspace";
import { fetchHugoGenes, updateGeneLists } from "../../store/api";
import { runCalculation } from "../../store/results/index";
import { ROUTES } from "../../common/routes";
import { SendToMenu } from "../send-to";
import { ExampleMenu } from "../example-menu";
import { DrugSearch } from "../drug-search";
import { drugLabelsFor, hasDoseLabels, isDrugDataset } from "../../utils/perturbationKind";

/*
let isLoaded = false;
var db;
const dbPromise = window.indexedDB.open("GeneListDB", 1);
*/

const comparableText = (value) => (value || "").trim().replace(/\s+/g, "\n");

// Pages whose sidebar ticks several datasets (components/dataset-selector): the
// lists are checked against all ticked datasets, not only the first one.
const MULTI_SELECT_SLICES = {
  [ROUTES.CORRELATION]: "correlation",
  [ROUTES.PATHFINDER]: "pathfinder",
  [ROUTES.DEREGULATED_GENES]: "deregulatedGenes",
  [ROUTES.GENESIGNATURE]: "genesignature",
};

const Genelist = ({
  setPerturbationList,
  coreSettings,
  isPerturbationList,
  setVisible = () => {},
  returnLists = () => {},
  isGeneSignature = false,
  listTitle = "",
  textTooltip = "",
  exampleVisible = true,
  closeButton = false,
  showSaveListCheckBox = false,
  genes = "",
  showAddList = false,
  showSavedGeneLists = true,
  newListName = undefined,
  // Redux core-settings field this list is bound to ("peturbationList" or
  // "targetGeneList"). Independent of `isPerturbationList`, which only says
  // what kind of symbols the list holds (used for validation and labels).
  field = undefined,
  runCalculation,
}) => {
  // Lists used in "add list" dialogs are not bound to Redux
  const boundField = showAddList
    ? null
    : field || (isPerturbationList ? "peturbationList" : "targetGeneList");

  // Drug mode: the list holds the treatments of a drug dataset. Its entries are
  // drug ids (hyphens are part of them), checked against the dataset only.
  const drugDataset = isDrugDataset(coreSettings?.cellLine) ? coreSettings.cellLine : null;
  const drugMode = !!drugDataset && !!boundField && isPerturbationList && !isGeneSignature;
  const drugModeRef = useRef(drugMode);
  drugModeRef.current = drugMode;

  // Current text of the textarea. A bound list starts with the value Redux
  // already holds, so mounting the sidebar never wipes the user's lists.
  const [currentGenes, setGenes] = useState(() =>
    boundField && !genes
      ? toModeText(coreSettings?.[boundField] || "", isGeneSignature, drugMode)
      : ""
  );
  const [currentGeneLists, setGeneLists] = useState([]); //sets the current gene lists in select box
  const [selectedGeneList, setSelectedGeneList] = useState(); //sets the currently selected gene list in the select box
  const [newGeneListName, setNewGeneListName] = useState(newListName);
  const [newGeneListDescription, setNewGeneListDescription] = useState();
  const [saveListChecked, setsaveListChecked] = useState(true);
  const [props, setProps] = useState({});
  const location = useLocation();
  const [isGeneSignaturePopupOpen, setGeneSignaturePopupOpen] = useState(false);
  const { pathname } = location;
  const currentGenesRef = useRef(currentGenes); // latest text, for callbacks
  currentGenesRef.current = currentGenes;
  const lastSyncedRef = useRef(null); // last value exchanged with Redux (read or written)
  const isFirstWriteRef = useRef(true); // the first write effect must not overwrite Redux
  const prevIsGeneSignatureRef = useRef(isGeneSignature);
  const modeTextRef = useRef({}); // text last used per mode ("signature" / "list")

  // Optimize geneListNames loading with useEffect
  const [geneListNames, setGeneListNames] = useState(new Set());

  useEffect(() => {
    let isMounted = true;
    get("geneListNames").then((val) => {
      if (isMounted) {
        setGeneListNames(val || new Set());
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // The name index is shared by every gene list box (and browser tab): always
  // read the stored set right before changing it, never write a stale copy.
  const updateGeneListNames = useCallback(async (mutate) => {
    const stored = await get("geneListNames");
    const names = new Set(stored ? [...stored] : []);
    mutate(names);
    await set("geneListNames", names);
    setGeneListNames(names);
    return names;
  }, []);

  // Get all available genelists from the database
  const getAllGenelists = () => {
    return get("geneListNames");
  };

  // Replace or remove whole entries (bubbles of the validator). Drug ids hold
  // hyphens and dots, so the list is always handled entry by entry.
  const replaceGene = useCallback(
    (oldSymbols, newSymbols) => {
      setGenes((current) =>
        replaceEntries(current, oldSymbols, newSymbols, {
          isGeneSignature: isGeneSignature && !drugModeRef.current,
        })
      );
    },
    [isGeneSignature]
  );

  //Retrieves local genelists from database (resolves with the list of names)
  const refreshList = useCallback(() => {
    return getAllGenelists()
      .then((genelists) => {
        const names = genelists ? [...genelists] : []; //converts sets to array
        setGeneLists(names);
        return names;
      })
      .catch((error) => {
        console.error(error);
        toast({
          message: {
            type: "Error",
            icon: true,
            heading: "Gene lists",
            content: "The saved gene lists could not be loaded. " + (error?.message || error),
          },
          autoClose: 2000,
        });
        throw error;
      });
  }, []);

  const genesChanged = useCallback(
    (value, options = {}) => {
      if (newGeneListName === selectedGeneList && !saveListChecked)
        setsaveListChecked(true);

      const raw = (value || "").toString();
      let normalizedValue;
      if (isGeneSignature) {
        normalizedValue = normalizeSignatureText(raw);
      } else {
        // Typing changes the text one character at a time. Anything bigger
        // (paste, example, loaded list) is de-duplicated right away; typed
        // text is de-duplicated when the field loses focus.
        const previous = currentGenesRef.current || "";
        const isBulkChange =
          options.dedupe === true || Math.abs(raw.length - previous.length) > 1;
        normalizedValue = normalizeListText(raw, { dedupe: isBulkChange });
      }

      setGenes(normalizedValue);
    },
    [newGeneListName, selectedGeneList, saveListChecked, isGeneSignature]
  );

  // Latest genesChanged for effects that must not re-run when it changes
  const genesChangedRef = useRef(genesChanged);
  genesChangedRef.current = genesChanged;

  // Get a genelist from the database based on ID
  const getGenelistById = (id) => {
    return get("genelist_" + id);
  };

  // Datasets the entries are checked against: the ticked ones on multi-dataset
  // pages, otherwise the selected dataset.
  const multiSlice = MULTI_SELECT_SLICES[pathname];
  const ticked = useSelector((state) =>
    multiSlice ? state?.settings?.[multiSlice]?.selectedDatasets : undefined
  );
  const cellLineId = coreSettings?.cellLine?.id;
  const validationKey = useMemo(() => {
    const ids = (Array.isArray(ticked) ? ticked : []).filter(Boolean);
    return (ids.length > 0 ? ids : [cellLineId].filter(Boolean)).join("|");
  }, [ticked, cellLineId]);

  // Each check gets a number; an answer that arrives after a newer check
  // started (more typing, another dataset) is dropped.
  const checkIdRef = useRef(0);
  const debouncedChangeHandler = useMemo(
    () =>
      debounce((genes) => {
        const checkId = ++checkIdRef.current;
        if (!genes || genes.trim().length === 0) return;
        const datasetIds = validationKey ? validationKey.split("|") : [];
        checkGenes(genes, isPerturbationList, datasetIds, isGeneSignature, { drugMode })
          .then((prop) => {
            if (checkId !== checkIdRef.current) return;
            setProps({ ...prop, replaceGene, drugMode });
          })
          .catch(() => {
            if (checkId !== checkIdRef.current) return;
            setProps({ validatingGenes: false, isEmpty: false, suggestions: Error(), drugMode });
          });
      }, 1000),
    [isPerturbationList, validationKey, isGeneSignature, replaceGene, drugMode]
  );

  const reduxValue = boundField ? coreSettings?.[boundField] ?? "" : null;

  // Redux -> textarea: only for changes made elsewhere (e.g. a gene list sent
  // from the enrichment table); values this component wrote itself are skipped.
  useEffect(() => {
    if (!boundField) return;
    if (reduxValue === lastSyncedRef.current) return;
    lastSyncedRef.current = reduxValue;

    const incoming = toModeText(reduxValue, isGeneSignature, drugModeRef.current);
    setGenes((prevGenes) =>
      comparableText(prevGenes) === comparableText(incoming) ? prevGenes : incoming
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduxValue, boundField]);

  // The same box is used for plain gene lists and for gene signatures (Gene
  // Signature page). When the mode changes, remember the text of the mode that
  // is left and bring back the text last used in the new mode; without one the
  // current text is converted (list -> "A+B+C", signature -> one gene per line).
  useEffect(() => {
    if (prevIsGeneSignatureRef.current === isGeneSignature) return;
    const previousMode = prevIsGeneSignatureRef.current ? "signature" : "list";
    const nextMode = isGeneSignature ? "signature" : "list";
    prevIsGeneSignatureRef.current = isGeneSignature;

    const currentText = currentGenesRef.current || "";
    modeTextRef.current[previousMode] = currentText;

    const remembered = modeTextRef.current[nextMode];
    if (typeof remembered === "string" && remembered.trim().length > 0) {
      setGenes(remembered);
    } else if (isGeneSignature) {
      setGenes(normalizeSignatureText(currentText));
    } else {
      setGenes(normalizeListText(currentText, { dedupe: true, fromSignature: !drugModeRef.current }));
    }
  }, [isGeneSignature]);

  // Textarea -> owner (Redux for the sidebar lists)
  useEffect(() => {
    if (boundField && isFirstWriteRef.current) {
      isFirstWriteRef.current = false;
      // The state was initialised from Redux: only write back when
      // normalisation changed the text.
      if (currentGenes === (coreSettings?.[boundField] ?? "")) return;
    }
    isFirstWriteRef.current = false;
    if (boundField) lastSyncedRef.current = currentGenes;
    setPerturbationList(currentGenes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentGenes, setPerturbationList]);

  // Validate the symbols (debounced) when the text or the dataset changes
  useEffect(() => {
    // Until the new check answers, say so instead of showing the last result
    checkIdRef.current += 1;
    setProps((previous) => ({ ...previous, validatingGenes: true, isEmpty: false, drugMode }));
    debouncedChangeHandler(currentGenes);
    return () => {
      if (typeof debouncedChangeHandler.cancel === "function") {
        debouncedChangeHandler.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentGenes, debouncedChangeHandler]);

  useEffect(() => {
    //When page loaded refresh genelist
    refreshList().catch(() => {});

    //check whether  all gene list exists if not download the all gene list
    fetchHugoGenes();

    //if gene and perturbation list was not downloaded before, download it.
    updateGeneLists(cellLineId);
  }, [cellLineId, refreshList]);

  // Genes handed in by the parent (e.g. "add list" dialog). Applied only when
  // the prop itself changes, so typing a name does not undo edits to the text.
  useEffect(() => {
    if (genes?.length > 1) genesChangedRef.current(genes, { dedupe: true });
  }, [genes]);

  const numberOfGenesEntered = currentGenes
    ? currentGenes
        .trim()
        .replace(isGeneSignature ? /[\s,;+-]+/g : /[\s,;+]+/g, "\n")
        .split("\n")
        .reduce((prev, step) => (step.trim() ? prev + 1 : prev), 0)
    : 0;

  // Insert a new genelist into the database
  const addGenelist = (genelistID, geneList) => {
    if (!genelistID || !geneList) return;

    get("genelist_" + genelistID)
      .then(async (existing) => {
        await set("genelist_" + genelistID, geneList);
        // (Re-)register the name: also repairs an index that lost the entry
        await updateGeneListNames((names) => names.add(genelistID));
        notifyWorkspaceChanged();

        toast({
          message: {
            type: "Success",
            icon: true,
            heading: "Genelist",
            content: existing
              ? "Genelist updated successfully"
              : "Gene list saved",
          },
          autoClose: 2000,
        });

        await refreshList();
        setSelectedGeneList(genelistID);
        setGenes(geneList.genes);
      })
      .catch((error) => {
        console.error(error);
        toast({
          message: {
            type: "Error",
            icon: true,
            heading: "Gene lists",
            content: "The gene list could not be saved. " + (error?.message || error),
          },
          autoClose: 3000,
        });
      });
  };

  // Remove a genelist from the database based on ID
  const removeGenelistById = (id) => {
    del("genelist_" + id)
      .then(async () => {
        await updateGeneListNames((names) => names.delete(id));
        notifyWorkspaceChanged();

        toast({
          message: {
            type: "Warning",
            icon: true,
            heading: "Genelist",
            content: "Genelist deleted successfully",
          },
          autoClose: 2000,
        });

        // The text in the box stays; only the selection of the deleted list ends
        await refreshList();
        setSelectedGeneList(undefined);
        setNewGeneListName(undefined);
        setNewGeneListDescription(undefined);
      })
      .catch((error) => {
        console.error(error);
      });
  };

  // Drug picker: add a drug to the list. Dose and cell-line tables have one
  // column per dose, so all doses of the drug are added there.
  const addDrug = (drug) => {
    const labels = drugLabelsFor(drug.id, drugDataset);
    const current = (currentGenesRef.current || "").trim();
    genesChanged(current ? `${current}\n${labels.join("\n")}` : labels.join("\n"), { dedupe: true });
  };

  // Random genes of the selected dataset (the former "Example" button)
  const loadRandomExample = async () => {
                      if (isGeneSignature)
                        genesChanged(
                          "HSPA5+DDIT3+EDEM1+PPP1R15A+HERPUD1+DNAJC3+DNAJB9+DNAJB11+MANF+HERPUD1+SDF2L1+HSP90B1+SELENOK+CDK2AP2+CALR-TUBB-SLC25A3-PTMA-PRDX1-PPIA-TUBB4B-HSPE1-CD59"
                        );
                      else {
                        let extension = "_perturb";
                        if (!isPerturbationList) extension = "_genes";
                        let genes = await get("geneList_" + cellLineId + extension);

                        if (!genes || genes.size === 0) {
                          toast({
                            message: {
                              type: "Warning",
                              icon: true,
                              heading: "Example",
                              content: drugMode
                                ? "The drug list of the selected dataset is not available yet. Please try again in a moment."
                                : "The gene list of the selected dataset is not available yet. Please try again in a moment.",
                            },
                            autoClose: 3000,
                          });
                          return;
                        }

                        genes = [...genes];

                        var exampleGeneCount = 50;
                        if (drugMode) {
                          // a few dozen treatments give a readable map
                          exampleGeneCount = Math.floor(Math.random() * 21) + 30;
                        } else if (
                          pathname === ROUTES.CORRELATION ||
                          pathname === ROUTES.DR ||
                          pathname === ROUTES.HEATMAP
                        ) {
                          exampleGeneCount =
                            Math.floor(Math.random() * 151) + 100;
                        } else if (pathname === ROUTES.PATHFINDER) {
                          exampleGeneCount =
                            Math.floor(Math.random() * 61) + 40;
                        }

                        const genelist = pickRandom(genes, exampleGeneCount).join(",");
                        genesChanged(genelist, { dedupe: true });
                      }
                    };

  return (
    <>
      <div className={styles.mainView} data-tour="genelist">
        <Card
          heading={
            <div style={{ width: "100%" }}>
              <Flex alignItems="center" justifyContent="space-between">
                <Heading>{listTitle}</Heading>
                {!isGeneSignature && numberOfGenesEntered > 0 && (
                  <SendToMenu
                    genes={() => currentGenes}
                    label="Send to"
                  />
                )}
                {exampleVisible && (
                  <ExampleMenu
                    kind={isGeneSignature ? "signature" : drugMode ? "drugs" : "list"}
                    onPick={(text) => genesChanged(text, { dedupe: !isGeneSignature })}
                    onRandom={isGeneSignature ? undefined : loadRandomExample}
                  />
                )}
                {closeButton && (
                  <Button
                    small
                    round
                    styles={styles.buttonMargin}
                    colored
                    icon={<FaTimesCircle />}
                    testId="genelist-close"
                    title="Close"
                    onClick={() => setVisible(false)}
                  />
                )}
              </Flex>{" "}
            </div>
          }
        >
          {isGeneSignature && (
            <Row spacing={0} width="100%" height="15%">
              <Button
                width={"100%"}
                label="Search published signatures"
                small
                styles={styles.buttonMargin}
                colored
                onClick={() => setGeneSignaturePopupOpen(true)}
              />
            </Row>
          )}

          {showSavedGeneLists && (
            <Row spacing={0} width="100%" height="15%">
              <div className={styles.subItems}>
                <Field
                  label={
                    "Saved " +
                    (isGeneSignature ? "gene signatures" : "gene lists")
                  }
                  labelLeft
                  labelWidth="90px"
                  helpText={
                    "Your locally saved " +
                    (isGeneSignature ? "gene signatures" : "gene lists")
                  }
                  className={styles.mainView}
                >
                  <Select
                    onChange={({ target: { value } }) => {
                      setSelectedGeneList(value);
                      setNewGeneListName(value);
                      setsaveListChecked(false);

                      getGenelistById(value)
                        .then((result) => {
                          setGenes(toModeText(result?.genes, isGeneSignature, drugMode));
                          setNewGeneListDescription(result?.description);
                        })
                        .catch((error) => {
                          console.error(error);
                        });
                    }}
                    options={currentGeneLists}
                    value={selectedGeneList}
                  />
                </Field>
              </div>
            </Row>
          )}

          {drugMode && (
            <Row spacing={0} width="100%">
              <div className={styles.subItems} data-testid="drug-picker">
                <DrugSearch
                  size="sm"
                  buttonLabel="Add"
                  placeholder="Add a drug: name, target or mechanism"
                  onSelect={addDrug}
                />
                <div style={{ marginTop: 3, fontSize: 11, color: "var(--gs-muted)" }}>
                  {hasDoseLabels(drugDataset)
                    ? "Adding a drug adds its three doses (0.05, 0.5 and 5 µM)."
                    : "Entries are drug ids, e.g. BORTEZOMIB."}
                </div>
                <Spacer height={4} />
              </div>
            </Row>
          )}

          <Row spacing={0} width="100%" height="70%">
            <div className={styles.subItems}>
              <TextArea
                width="100%"
                placeholder={textTooltip}
                tooltip={textTooltip}
                rows={8}
                resize="vertical"
                value={currentGenes}
                onChange={({ target: { value } }) => genesChanged(value)}
                onBlur={() => {
                  // Remove duplicates once editing is finished
                  if (!isGeneSignature) {
                    setGenes((prevGenes) =>
                      normalizeListText(prevGenes, { dedupe: true })
                    );
                  }
                }}
              />
              <Spacer height={3} />
              {currentGenes.length > 0 && (
                <GeneSymbolValidatorMessage {...props} />
              )}

              <Spacer height={3} />
              <Text>
                {numberOfGenesEntered +
                  (isGeneSignature
                    ? " genes in the signature"
                    : drugMode
                      ? hasDoseLabels(drugDataset)
                        ? " treatments"
                        : " drugs"
                      : isPerturbationList
                        ? " perturbations"
                        : " genes")}
              </Text>
            </div>
          </Row>
          {showAddList && (
            <>
              <Divider margin={10} />
              <Field
                label={"Name"}
                labelLeft
                labelWidth="90px"
                className={styles.mainView}
              >
                <Input
                  value={newGeneListName}
                  small
                  onChange={({ target: { value } }) => {
                    setNewGeneListName(value);
                  }}
                  placeholder="Please enter a name for the list (required)"
                />
              </Field>
              <Field
                label={"Description"}
                labelLeft
                labelWidth="90px"
                className={styles.mainView}
              >
                <Input
                  small
                  value={newGeneListDescription}
                  onChange={({ target: { value } }) =>
                    setNewGeneListDescription(value)
                  }
                  placeholder={"Enter a description for the list."}
                />
              </Field>
              <Divider margin={10} />
            </>
          )}
          <Row spacing={0} width="100%" height="15%">
            <div className={styles.subItems}>
              <Flex
                alignItems="center"
                justifyContent="space-between"
                //className={styles.mainView}
                //  style={{width: "100%"}}
              >
                <Button
                  small
                  colored="danger"
                  disabled={
                    selectedGeneList === undefined ||
                    currentGeneLists.length === 0 ||
                    newGeneListName !== selectedGeneList
                  }
                  icon={<FaTrash />}
                  label="Delete"
                  onClick={() => {
                    removeGenelistById(selectedGeneList);
                  }}
                />
                {showSaveListCheckBox && (
                  <CheckBox
                    label={
                      newGeneListName === selectedGeneList
                        ? "Update the list"
                        : "Add to my gene lists"
                    }
                    onChange={() => setsaveListChecked(!saveListChecked)}
                    checked={saveListChecked}
                  />
                )}

                {showAddList && (
                  <Button
                    small
                    colored
                    label="ADD LIST"
                    icon={<FaPlusSquare />}
                    disabled={
                      numberOfGenesEntered === 0 ||
                      !newGeneListName ||
                      newGeneListName.trim().length < 3
                    }
                    onClick={() => {
                      if (saveListChecked) {
                        addGenelist(newGeneListName, {
                          label: newGeneListName,
                          timestamp: Date.now(),
                          value: newGeneListName,
                          genes: currentGenes,
                          description: newGeneListDescription,
                        });
                      }
                      if (
                        returnLists({
                          name: newGeneListName,
                          description: newGeneListDescription,
                          genes: currentGenes,
                        })
                      )
                        setVisible(false);
                    }}
                  />
                )}

                {!showAddList && (
                  <Popover
                    showCloseButton
                    disabled={numberOfGenesEntered === 0}
                    content={
                      <>
                        <Field
                          label={"Name"}
                          labelLeft
                          labelWidth="70px"
                          className={styles.mainView}
                        >
                          <Input
                            width={250}
                            value={newGeneListName}
                            placeholder="Please enter a name for the list (required)"
                            small
                            onChange={({ target: { value } }) =>
                              setNewGeneListName(value)
                            }
                          />
                        </Field>
                        <Field
                          label={"Description"}
                          labelLeft
                          labelWidth="70px"
                        >
                          <Input
                            small
                            value={newGeneListDescription}
                            onChange={({ target: { value } }) =>
                              setNewGeneListDescription(value)
                            }
                            placeholder={"Enter a description for the list."}
                          />
                        </Field>
                        <Flex justifyContent={"flex-end"}>
                          <Button
                            colored="success"
                            small
                            label="Save"
                            icon={<FaSave />}
                            disabled={
                              !newGeneListName ||
                              newGeneListName.trim().length < 3 ||
                              numberOfGenesEntered === 0
                            }
                            onClick={() => {
                              addGenelist(newGeneListName, {
                                label: newGeneListName,
                                timestamp: Date.now(),
                                value: newGeneListName,
                                genes: currentGenes,
                                description: newGeneListDescription,
                              });
                              //set genelist to current one
                              document.body.click();
                            }}
                          />
                        </Flex>
                      </>
                    }
                  >
                    <Button
                      small
                      colored
                      label="Save list"
                      icon={<FaSave />}
                      disabled={numberOfGenesEntered === 0}
                    />
                  </Popover>
                )}
              </Flex>
            </div>
          </Row>
        </Card>
      </div>
      <GeneSignatureSearchPopup
        open={isGeneSignaturePopupOpen}
        onClose={() => setGeneSignaturePopupOpen(false)}
        onGeneListSelect={(geneList) => {
          genesChanged(geneList);
        }}
        onSelectAndCalculate={() => {
          // Auto-trigger calculation if we're on gene signature page
          if (isGeneSignature && pathname === ROUTES.GENESIGNATURE) {
            // Small delay to ensure the gene list is updated in Redux first
            setTimeout(() => {
              runCalculation(ROUTES.GENESIGNATURE);
            }, 200);
          }
        }}
      />
    </>
  );
};

const mapStateToProps = ({ settings }) => ({
  coreSettings: settings?.core ?? {},
});

const mapDispatchToProps = {
  coreSettingsChanged,
  runCalculation,
};

const MainContainer = connect(mapStateToProps, mapDispatchToProps)(Genelist);

export { MainContainer as Genelist };
