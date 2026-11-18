// src/components/GeneListSearchPopup.js
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";

import {
  MaterialReactTable,
  useMaterialReactTable,
} from "material-react-table";
import { mrtLook } from "../../utils/tableStyle";
import { 
  Box, 
  Rating, 
  Typography, 
  Chip,
  Divider,
  Button
} from "@mui/material";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  TextField,
  DialogActions,
  Alert,
  Snackbar,
} from "@mui/material";
import { SERVER_ADDRESS } from "../../store/api/config";
import { formulaGeneSymbols } from "../../utils/geneFormula";

const isDevEnv = process.env.NODE_ENV !== "production";
const debugLog = (...args) => {
  if (isDevEnv) {
    console.log(...args);
  }
};
const debugError = (...args) => {
  if (isDevEnv) {
    console.error(...args);
  }
};

// Backend address comes from the shared API configuration.
const SERVER_ADRESS = SERVER_ADDRESS;

// Gene symbols of a signature / gene list. Uses the shared formula rules, so
// "A + B - C" is three genes and a hyphenated symbol such as HLA-A stays whole.
const signatureGenes = (input) => formulaGeneSymbols(input);

// Ids of the lists whose popularity this browser session has already bumped
// (sessionStorage; a module-level set when storage is unavailable).
const BUMPED_KEY = "genesetr.popularityBumped";
const bumpedInMemory = new Set();
const shouldBumpPopularity = (id) => {
  if (id === undefined || id === null) return false;
  const key = String(id);
  let stored = [];
  try {
    stored = JSON.parse(sessionStorage.getItem(BUMPED_KEY) || "[]");
    if (!Array.isArray(stored)) stored = [];
  } catch {
    stored = [];
  }
  if (bumpedInMemory.has(key) || stored.includes(key)) return false;
  bumpedInMemory.add(key);
  try {
    sessionStorage.setItem(BUMPED_KEY, JSON.stringify([...stored, key].slice(-500)));
  } catch {
    // storage full or blocked: the in-memory set still covers this page
  }
  return true;
};

const GeneSignatureSearchPopup = ({ open, onClose, onGeneListSelect, onSelectAndCalculate }) => {
  const [isError, setIsError] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);
  const [rowCount, setRowCount] = useState(0);
  
  //table state
  const [columnFilters, setColumnFilters] = useState([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState([]);

  const [geneSignatures, setGeneSignatures] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedGeneSignature, setSelectedGeneSignature] = useState(null);

  // Form state for suggesting new gene signatures
  const [showSuggestionForm, setShowSuggestionForm] = useState(false);
  const [name, setName] = useState("");
  const [genes, setGenes] = useState("");
  const [source, setSource] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Notification state
  const [notification, setNotification] = useState({ open: false, message: "", severity: "success" });

  // Process gene input to handle different formats (+ - comma ; newline)
  const processGeneInput = (input) => signatureGenes(input).join(';');

  // Request bookkeeping for the signature list: only the newest request may
  // update the table, and a pending debounced call is replaced, not stacked.
  const fetchSeqRef = useRef(0);
  const fetchTimerRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (fetchTimerRef.current) clearTimeout(fetchTimerRef.current);
    };
  }, []);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const processedGenes = processGeneInput(genes);
      
      debugLog(`Submitting gene signature to: ${SERVER_ADRESS}/gene-signature/`);
      const response = await fetch(`${SERVER_ADRESS}/gene-signature/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          genes: processedGenes,
          source: source.trim(),
          notes: notes.trim(),
        }),
      });
      
      if (!response.ok) {
        let errorMessage = `HTTP Error: ${response.status} ${response.statusText}`;
        try {
          const errorData = await response.json();
          if (errorData.error?.message) {
            errorMessage = errorData.error.message;
          }
        } catch {
          // If response is not JSON, use default message
        }
        throw new Error(errorMessage);
      }

      // Success - response is ok
      const responseData = await response.json();
      setName("");
      setGenes("");
      setSource("");
      setNotes("");
      setShowSuggestionForm(false);
      setNotification({
        open: true,
        message: "Thank you for your gene signature suggestion! We will review and add it to our database.",
        severity: "success"
      });
      getGeneSignatures(); // Refresh the list
    } catch (error) {
      debugError("Error:", error);
      setNotification({
        open: true,
        message: `The gene signature could not be submitted: ${error.message}. Please try again later.`,
        severity: "error"
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [name, genes, source, notes, SERVER_ADRESS]);

  const handleCancelSuggestion = () => {
    // Reset form and go back to main view
    setName("");
    setGenes("");
    setSource("");
    setNotes("");
    setShowSuggestionForm(false);
  };

  // Debounced (300 ms) fetch of the signature list. A new call cancels the
  // pending one, and responses of superseded requests are ignored, so the
  // table always shows the result of the latest search text.
  const getGeneSignatures = useCallback(() => {
    const params = new URLSearchParams({
      list_name: globalFilter ?? "",
    });
    const url = `${SERVER_ADRESS}/gene-signatures/?${params.toString()}`;

    if (fetchTimerRef.current) clearTimeout(fetchTimerRef.current);
    const seq = ++fetchSeqRef.current;

    fetchTimerRef.current = setTimeout(async () => {
      fetchTimerRef.current = null;
      const isCurrent = () => isMountedRef.current && fetchSeqRef.current === seq;
      setIsLoading(true);
      try {
        const data = await sendGetRequest(url);
        if (!isCurrent()) return;
        debugLog("API call succeeded:", data);
        const rows = Array.isArray(data) ? data : [];
        setRowCount(rows.length);
        setGeneSignatures(rows);
        setIsError(false);
      } catch (error) {
        if (!isCurrent()) return;
        debugError("API call failed:", error);
        setIsError(true);
        setNotification({
          open: true,
          message: error?.message || "The gene signatures could not be loaded. Please try again later.",
          severity: "error"
        });
      } finally {
        // Always leave the loading state, also after a failure
        if (isCurrent()) {
          setIsLoading(false);
          setIsRefetching(false);
        }
      }
    }, 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalFilter]);

  async function sendGetRequest(url) {
    try {
      debugLog(`Making request to: ${url}`);
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
      });
      
      if (!response.ok) {
        // Try to get error details from response
        let errorMessage = `HTTP Error: ${response.status} ${response.statusText}`;
        try {
          const errorData = await response.json();
          if (errorData.error?.message) {
            errorMessage = errorData.error.message;
          }
        } catch {
          // If response is not JSON, use default message
        }
        throw new Error(errorMessage);
      }

      const json = await response.json();
      debugLog("Success:", json);
      setIsError(false); // Clear error on success
      return json;
    } catch (error) {
      setIsError(true);
      debugError("API call failed:", error);
      debugError("Request URL:", url);
      
      // More specific error messages
      if (error.name === 'TypeError' && (error.message === 'Failed to fetch' || error.message.includes('NetworkError'))) {
        throw new Error(
          "Cannot reach the GeneSetR server. Check your internet connection and try again; " +
            "if the problem persists, the service may be temporarily unavailable."
        );
      }
      // Re-throw with more context
      throw new Error(`The gene signature database could not be loaded: ${error.message || "unknown error"}`);
    }
  }

  // Load when the dialog opens and whenever the search text changes while it
  // is open (getGeneSignatures changes with globalFilter). Nothing is fetched
  // while the dialog is closed.
  useEffect(() => {
    if (open) {
      getGeneSignatures();
    }
  }, [open, getGeneSignatures]);

  const handleRowClick = (row) => {
    setSelectedGeneSignature(row.original);
  };

  const handleSelect = async () => {
    if (!selectedGeneSignature) return;
    
    // Popularity is a nice-to-have counter: fire and forget, so a failed or
    // rate-limited (429) request can never block selecting a signature or show
    // anything. Each list counts at most once per browser session: every bump
    // also uses up one of the client's anonymous writes.
    if (shouldBumpPopularity(selectedGeneSignature.id)) {
      axios
        .post(
          `${SERVER_ADRESS}/gene-signature/${encodeURIComponent(selectedGeneSignature.id)}/increase-popularity`,
          {},
          {
            headers: {
              "Content-Type": "application/json",
              "Accept": "application/json",
            }
          }
        )
        .catch((error) => debugError("Error increasing popularity:", error));
    }

    try {
      // Pass the gene list to parent component
      onGeneListSelect(selectedGeneSignature.genes);
      
      // Trigger auto-calculation if callback is provided
      if (onSelectAndCalculate) {
        onSelectAndCalculate();
      }
      
      onClose();
    } catch (error) {
      debugError("Error selecting gene signature:", error);
      setNotification({
        open: true,
        message: "Error selecting gene signature. Please try again.",
        severity: "error"
      });
    }
  };

  //column definitions
  const columns = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Gene Signature",
        enableHiding: false,
        enablePinning: true,
        maxSize: 300,
        minSize: 200,
        enableColumnFilter: false,
      },
      {
        enableColumnFilter: false,
        accessorKey: "geneCount",
        Cell: ({ row }) => {
          // Handle all possible gene separator formats that might exist in the database
          const genesString = row.original.genes || "";
          const geneCount = genesString ? signatureGenes(genesString).length : 0;
          return (
            <Box display="flex" justifyContent="center" alignItems="center" width="100%">
              <Chip label={geneCount} size="small" color="primary" />
            </Box>
          );
        },         
        header: "Genes",
        enableHiding: false,
        maxSize: 80,
        minSize: 50,
        size: 50,
        enableColumnActions: false,
        muiTableBodyCellProps: {
          align: 'center'
        }
      },
      {
        enableColumnFilter: false,
        accessorKey: "source",
        header: "Source",
        enableHiding: false,
        maxSize: 250,
        minSize: 120,
        size:150,
        Cell: ({ cell }) => (
          <Typography variant="body2" noWrap title={cell.getValue()}>
            {cell.getValue() || "N/A"}
          </Typography>
        ),
      },
      {
        enableColumnFilter: false,
        accessorKey: "popularity",
        header: "Popularity",
        enableHiding: false,
        maxSize: 100,
        minSize: 60,
        size:60,
        enableColumnActions: false,
        Cell: ({ cell }) => (
          <Chip label={cell.getValue() || 0} size="small" variant="outlined" />
        ),
      },
      {
        enableColumnFilter: false,
        accessorKey: "notes",
        header: "Notes",
        enableHiding: false,
        maxSize: 200,
        minSize: 100,
        Cell: ({ cell }) => (
          <Typography variant="body2" noWrap title={cell.getValue()}>
            {cell.getValue() || ""}
          </Typography>
        ),
      },      
    ],
    []
  );

  const table = useMaterialReactTable({
    ...mrtLook(),
    columns,
    data: geneSignatures || [],
    muiTableBodyRowProps: ({ row }) => ({
      onClick: () => handleRowClick(row),
      sx: {
        cursor: 'pointer',
        backgroundColor: selectedGeneSignature?.id === row.original.id ? 'var(--gs-selected)' : 'var(--gs-surface)',
        '&:hover > td': {
          backgroundColor: selectedGeneSignature?.id === row.original.id ? 'var(--gs-selected)' : 'var(--gs-hover)',
        },
      },
    }),
    enableColumnFilters: false,
    enableHiding: false,
    enableRowSelection: false,
    enableColumnOrdering: false,
    enableGlobalFilter: true,
    enableEditing: false,
    enableColumnFilterModes: false,
    positionGlobalFilter: "left",
    // Virtualization settings
    enablePagination: false, // Disable pagination
    enableRowVirtualization: true, // Enable row virtualization
    muiTableContainerProps: {
      sx: {
        height: '100%', // Fill 100% of available space
        flex: 1, // Take up remaining space
        minHeight: 0, // Allow flexbox to shrink
      },
    },
    enableStickyHeader: true,
    initialState: {
      showGlobalFilter: true,
      density: "compact",
    },
    muiToolbarAlertBannerProps: isError
      ? {
          color: "error",
          children: "The gene signatures could not be loaded. Please try again later.",
        }
      : undefined,
    onGlobalFilterChange: setGlobalFilter,
    rowCount: geneSignatures?.length || 0,
    state: {
      globalFilter,
      isLoading,
      showAlertBanner: isError,
      showProgressBars: isRefetching,
      sorting,
    },
  });

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            height: "72vh",
            maxHeight: "72vh",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Box>
              <Typography variant="h6">
                {showSuggestionForm ? "Suggest New Gene Signature" : "Gene Signatures"}
              </Typography>
              {selectedGeneSignature && !showSuggestionForm && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Selected: <strong>{selectedGeneSignature.name}</strong>
                </Typography>
              )}
            </Box>
            {!showSuggestionForm && (
              <Button
                variant="contained"
                onClick={() => setShowSuggestionForm(true)}
                size="small"
              >
                Suggest Gene Signature
              </Button>
            )}
          </Box>
        </DialogTitle>
        
        <DialogContent sx={{ pb: 1, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {showSuggestionForm ? (
            // Suggestion Form View
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
              <TextField
                label="Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                fullWidth
                required
                variant="outlined"
                size="small"
              />
              
              <TextField
                label="Genes *"
                value={genes}
                onChange={(e) => setGenes(e.target.value)}
                fullWidth
                required
                multiline
                rows={4}
                variant="outlined"
                size="small"
                helperText="Enter genes separated by +, -, comma, semicolon, or new lines"
              />
              
              <TextField
                label="Source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                fullWidth
                variant="outlined"
                size="small"
                helperText="e.g., PubMed ID, DOI, URL, or paper citation"
              />
              
              <TextField
                label="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                fullWidth
                multiline
                rows={3}
                variant="outlined"
                size="small"
                helperText="Additional information about this gene signature"
              />
            </Box>
          ) : (
            // Main Table View
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <MaterialReactTable table={table} />
            </Box>
          )}
        </DialogContent>
        
        <DialogActions>
          {showSuggestionForm ? (
            // Suggestion Form Actions
            <>
              <Button onClick={handleCancelSuggestion} variant="outlined">
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit}
                variant="contained" 
                disabled={isSubmitting || !name.trim() || !genes.trim()}
                color="primary"
              >
                {isSubmitting ? "Submitting..." : "Submit"}
              </Button>
            </>
          ) : (
            // Main View Actions
            <>
              <Button onClick={onClose} variant="outlined">
                Cancel
              </Button>
              <Button 
                onClick={handleSelect} 
                variant="contained" 
                disabled={!selectedGeneSignature}
                color="primary"
              >
                Select
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={() => setNotification({ ...notification, open: false })}
      >
        <Alert
          onClose={() => setNotification({ ...notification, open: false })}
          severity={notification.severity}
          sx={{ width: '100%' }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default GeneSignatureSearchPopup;
