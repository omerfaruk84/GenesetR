import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { safeJsonParse } from "../../utils/jsonUtils";
import {
  Spacer,
  Card,
  Text,
  Toggle,
  Flex,
} from "@oliasoft-open-source/react-ui-library";
import { MaterialReactTable } from 'material-react-table';
import { useSelector } from "react-redux";
import { FaSortAmountUpAlt, FaSortAmountDownAlt } from 'react-icons/fa';
import { getGeneInfo } from "../../utils/geneFunctionUtils";
import { TableExportButtons } from "../export-buttons";
import {
  buildTopBottomGeneLists,
  geneListsEqual,
  flattenColumns,
} from "../../utils/geneListUtils";
import { EnrichmentPanel } from "../local-enrichment";
import { withErrorBoundary } from "../error-boundary";
import styles from "./multidataset-comparison.module.scss";
import { EmptyState, Notice, ToolbarButton, PillTabs as Tabs } from "../ui";
import { mrtLook, numericColumn } from "../../utils/tableStyle";
import { mergeLabelValues, scaleFactorOf, scaledAverage } from "../../utils/datasetJoin";

// Table look shared with the other result tables (no pagination: rows are virtualised)
const TABLE_LOOK = mrtLook({ maxHeight: "50vh" });

// Enrichment gene lists of the comparison table. Always derived from the
// "average" score column, never from the order the rows are displayed in.
const COMPARISON_LIST_OPTIONS = {
  geneKey: "gene",
  scoreKey: "average",
  allPositive: "All Positive",
  allNegative: "All Negative",
  topLabel: (n) => `Top ${n} Positive`,
  bottomLabel: (n) => `Bottom ${n} Negative`,
};

const MultiDatasetComparison = ({ data }) => {
  const [selectedMainTab, setSelectedMainTab] = useState({ value: 0, label: "Perturbation Effects (Downstream Effects)" });
  const [selectedSubTab, setSelectedSubTab] = useState({ value: 0, label: "Downstream Targets" });
  const [showRanks, setShowRanks] = useState(true);
  const [minDatasets, setMinDatasets] = useState(1); // Filter: minimum datasets per gene
  const [rankOrder, setRankOrder] = useState('asc'); // 'asc' = lowest values get rank 1, 'desc' = highest values get rank 1
  const [selectedDatasets, setSelectedDatasets] = useState(new Set()); // Selected datasets for filtering
  
  // Enrichment tab state
  const [enrichmentTab, setEnrichmentTab] = useState({
    label: "Gene-set enrichment",
    value: "gsea",
  });
  
  // State for gene lists based on sorted table data
  const [currentGeneLists, setCurrentGeneLists] = useState({});
  
  // State for table sorting and filtering
  const [sorting, setSorting] = useState(showRanks ? [{ id: 'average_rank', desc: false }] : [{ id: 'average', desc: true }]);
  const [columnFilters, setColumnFilters] = useState([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const debounceTimerRef = useRef(null);
  
  // Gene tooltip of the first column: { symbol, info, left, top } or null
  const [geneTip, setGeneTip] = useState(null);
  // Incremented on every hover start/end so a slow gene-info lookup cannot
  // show a tooltip for a cell the pointer has already left.
  const hoverTokenRef = React.useRef(0);
  // Display names of the datasets (the registry's names, not the ids)
  const datasetList = useSelector((state) => state.settings?.core?.datasetList);
  const datasetName = useCallback(
    (id) => (datasetList || []).find((d) => d?.id === id)?.name || id,
    [datasetList]
  );

  // Tab options for enrichment
  const tabOptions = [
    {
      label: "Gene-set enrichment",
      value: "gsea",
    },
  ];

  const cleanupTooltip = () => {
    hoverTokenRef.current += 1;
    setGeneTip(null);
  };

  // A tooltip belongs to the table it was opened in
  React.useEffect(() => {
    setGeneTip(null);
  }, [selectedMainTab, selectedSubTab]);

  // Reset sub-tab when main tab changes - MUST be before conditional returns
  React.useEffect(() => {
    // Get the appropriate sub-tab options for the selected main tab
    const newSubTabOptions = selectedMainTab.value === 0 
      ? [
          { value: 0, label: "Downstream Targets" },
          { value: 1, label: "Correlation (Similar Perturbations)" },
        ]
      : [
          { value: 0, label: "Upstream Regulators" },
          { value: 1, label: "Correlation (Similar Expressional Profile)" },
        ];
    
    setSelectedSubTab({ value: 0, label: newSubTabOptions[0].label });
  }, [selectedMainTab.value]);

  // Update rank order based on selected sub-tab
  React.useEffect(() => {
    if (selectedSubTab.value === 1) {
      // Correlation tabs - default to high to low (desc) for better correlation visibility
      setRankOrder('desc');
    } else {
      // Expression tabs - default to low to high (asc) for traditional ranking
      setRankOrder('asc');
    }
  }, [selectedSubTab.value]);

  // Parse the data
  const parsedData = useMemo(() => {
    if (!data) return null;
    try {
      return safeJsonParse(data);
    } catch (error) {
      return null;
    }
  }, [data]);

  // Initialize selected datasets when data changes
  React.useEffect(() => {
    if (parsedData && parsedData.datasets) {
      // Initialize with all datasets selected
      setSelectedDatasets(new Set(parsedData.datasets));
    }
  }, [parsedData]);

  // Helper function to check which datasets have data
  const getDatasetsWithData = (dataSection) => {
    const datasetsWithData = new Set();
    const allDatasets = parsedData?.datasets || [];
    
    allDatasets.forEach(dataset => {
      // Check if any gene has data for this dataset
      const hasData = Object.values(dataSection).some(values => {
        const value = values[dataset];
        return value !== undefined && value !== null && typeof value === 'number' && !isNaN(value);
      });
      
      if (hasData) {
        datasetsWithData.add(dataset);
      }
    });
    
    return datasetsWithData;
  };

  // Columns and rows of the table exports (CSV, TSV, Excel): the grouped
  // headers are flattened to the columns that hold values
  const exportColumns = () =>
    flattenColumns(tableData.columns)
      .filter((col) => typeof col?.accessorKey === "string")
      .map((col) => ({ accessorKey: col.accessorKey, header: String(col.header || col.accessorKey) }));
  const exportName = () =>
    [parsedData?.gene || "gene", selectedMainTab.value === 0 ? "knockdown-effects" : "perturbed-by", selectedSubTab.value === 0 ? "values" : "correlation"].join("-");

  const mainTabOptions = [
    { value: 0, label: "Perturbation Effects (Downstream Effects)" },
    { value: 1, label: "Perturbed By (Upstream Regulators)" },
  ];

  // Get sub-tab options - different for each main tab to provide better context
  const getSubTabOptions = () => {
    if (selectedMainTab.value === 0) {
      // Perturbation Effects (Downstream Effects)
      return [
        { value: 0, label: "Downstream Targets" },
        { value: 1, label: "Correlation (Similar Perturbations)" },
      ];
    } else {
      // Perturbed By (Upstream Regulators)
      return [
        { value: 0, label: "Upstream Regulators" },
        { value: 1, label: "Correlation (Similar Expressional Profile)" },
      ];
    }
  };

  // Get dynamic sub-tab options
  const subTabOptions = getSubTabOptions();

  // Helper function to calculate ranks for a dataset column
  const calculateRanks = (dataSection, datasetColumns, order = 'desc') => {
    // Create a deep copy to avoid modifying the original data
    const rankedData = {};
    Object.entries(dataSection).forEach(([gene, values]) => {
      rankedData[gene] = { ...values }; // Shallow copy of each gene's data
    });
    
    // Calculate ranks for each dataset column
    datasetColumns.forEach(dataset => {
      // Get all valid values for this dataset
      const datasetValues = [];
      Object.entries(dataSection).forEach(([gene, values]) => {
        const value = values[dataset];
        if (typeof value === 'number' && !isNaN(value)) {
          datasetValues.push({ gene, value });
        }
      });
      
      // Sort based on rank order preference
      if (order === 'desc') {
        // Descending: highest value gets rank 1
        datasetValues.sort((a, b) => b.value - a.value);
      } else {
        // Ascending: lowest value gets rank 1
        datasetValues.sort((a, b) => a.value - b.value);
      }
      
      // Rank as a percentile of the dataset ("top 2.5 %"): datasets measure
      // different numbers of genes, so raw ranks are not comparable and their
      // average would favour genes measured only in small datasets.
      const n = datasetValues.length;
      datasetValues.forEach((item, index) => {
        const percentile = ((index + 1) / n) * 100;
        rankedData[item.gene][`${dataset}_rank`] = Math.round(percentile * 10) / 10;
      });
    });
    
    // Average percentile of each gene over the datasets that measured it
    Object.keys(rankedData).forEach(gene => {
      const ranks = datasetColumns
        .map(dataset => rankedData[gene][`${dataset}_rank`])
        .filter(rank => typeof rank === 'number');
      
      if (ranks.length > 0) {
        rankedData[gene].average_rank = Math.round((ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length) * 10) / 10;
      }
    });
    
    return rankedData;
  };


  // Helper function to create table data from the parsed results
  const createTableData = (dataSection) => {
    if (!dataSection || Object.keys(dataSection).length === 0) {
      return { columns: [], data: [] };
    }

    const entries = Object.entries(dataSection);
    if (entries.length === 0) return { columns: [], data: [] };

    // Get datasets that have data and are selected
    const datasetsWithData = getDatasetsWithData(dataSection);
    const availableDatasets = parsedData?.datasets || [];
    const datasetColumns = availableDatasets.filter(dataset => 
      selectedDatasets.has(dataset) && datasetsWithData.has(dataset)
    );
    
    // We always calculate averages now in frontend
    const hasAverage = true;

    // Filter genes by minimum dataset count and calculate averages
    const filteredData = {};
    Object.entries(dataSection).forEach(([gene, values]) => {
      // Check which selected datasets have valid data for this gene
      const validValues = datasetColumns
        .map(dataset => values[dataset])
        .filter(val => val !== undefined && val !== null && typeof val === 'number' && !isNaN(val));
      
      if (validValues.length >= minDatasets) {
        // Average over the selected datasets; z values (up/downstream) are
        // first divided by each dataset's z scale, correlations are not.
        const selectedValues = {};
        datasetColumns.forEach((dataset) => {
          selectedValues[dataset] = values[dataset];
        });
        const mean = scaledAverage(selectedValues, sectionScales);
        const average = mean === null ? null : Math.round(mean * 1000) / 1000;
        
        // Create row with only selected dataset columns
        const rowData = {};
        datasetColumns.forEach(dataset => {
          rowData[dataset] = values[dataset]; // This might be undefined for some datasets
        });
        rowData.average = average;
        
        filteredData[gene] = rowData;
      }
    });

    // Calculate ranks if showing ranks
    const processedData = showRanks ? calculateRanks(filteredData, datasetColumns, rankOrder) : filteredData;

    // Material React Table column format - ensure Average column is always last
    const columns = [];
    
    // 1. Gene/Perturbation column (first) with tooltip - wrapped in parent column for consistency
    columns.push({
      id: "gene_group_comparison", // Required when using non-string header
      header: "", // Empty header for parent column
      columns: [{
        accessorKey: "gene", 
        header: "Gene/Perturbation",
        size: 150,
        enableColumnActions: false, // Disable three dots menu
      Cell: ({ cell }) => {
        const geneSymbol = cell.getValue();
        return (
          <div
            style={{ 
              cursor: 'help',
              textDecoration: 'underline dotted',
              color: 'var(--gs-link)',
              fontWeight: 600,
            }}
            onMouseEnter={async (e) => {
              // Capture the position now; the event target is not reliable
              // after the await.
              const rect = e.currentTarget.getBoundingClientRect();
              const hoverToken = ++hoverTokenRef.current;
              let info = null;
              try {
                info = await getGeneInfo(geneSymbol);
              } catch (error) {
                info = null;
              }
              // The pointer left (or moved to another gene) while loading.
              if (hoverTokenRef.current !== hoverToken) return;
              setGeneTip({ symbol: String(geneSymbol ?? ""), info, left: rect.right + 10, top: rect.top });
            }}
            onMouseLeave={cleanupTooltip}
          >
            {geneSymbol}
          </div>
        );
      },
      }],
    });
    
    // 2. Dataset columns (middle) - grouped under header
    const datasetCols = datasetColumns.map(dataset => {
      const datasetName = dataset === 'K562gwps' ? 'K562' : 
                         dataset === 'HCT116gwps' ? 'HCT116' : 
                         dataset === 'HEK293gwps' ? 'HEK293' : dataset;
      
      return {
        accessorKey: showRanks ? `${dataset}_display` : dataset,
        header: datasetName,
        size: showRanks ? 70 : 50, // Reduced width
        enableColumnActions: false, // Disable three dots menu
        ...numericColumn,
        Cell: ({ cell }) => {
          const value = cell.getValue();
          if (showRanks) {
            return value || '';
          } else {
            return typeof value === 'number' ? value.toFixed(2) : (value || '');
          }
        },
        sortingFn: (rowA, rowB, columnId) => {
          const aValue = rowA.getValue(columnId);
          const bValue = rowB.getValue(columnId);
          
          // Always put empty/null/undefined values at the end
          if ((aValue === null || aValue === undefined || aValue === '') && (bValue === null || bValue === undefined || bValue === '')) {
            return 0; // Both empty, maintain order
          }
          if (aValue === null || aValue === undefined || aValue === '') {
            return 1; // A is empty, put it after B
          }
          if (bValue === null || bValue === undefined || bValue === '') {
            return -1; // B is empty, put it after A
          }
          
          // For ranks (string format like "1 (0.123)")
          if (showRanks && typeof aValue === 'string' && typeof bValue === 'string') {
            const aRank = parseFloat(aValue.split(' ')[0]);
            const bRank = parseFloat(bValue.split(' ')[0]);
            return aRank - bRank;
          }
          
          // For numeric values
          const aNum = typeof aValue === 'number' ? aValue : parseFloat(aValue);
          const bNum = typeof bValue === 'number' ? bValue : parseFloat(bValue);
          
          if (isNaN(aNum) && isNaN(bNum)) return 0;
          if (isNaN(aNum)) return 1;
          if (isNaN(bNum)) return -1;
          
          return aNum - bNum;
        }
      };
    });
    
    // Add grouped header for dataset columns
    columns.push({
      header: showRanks ? "Top % (Score)" : "Score",
      columns: datasetCols,
      // Don't disable filters on the grouped header - filters should only appear on child columns
      // The grouped header itself doesn't need filter properties
    });
    
    // 3. Average column (always last) - wrapped in parent column for consistency
    if (hasAverage) {
      columns.push({
        id: "average_group_comparison", // Required when using non-string header
        header: "", // Empty header for parent column
        columns: [{
          accessorKey: showRanks ? "average_rank" : "average", 
          header: showRanks ? "Avg top %" : sectionScales ? "Average (scaled z)" : "Average",
          size: 100,
          enableColumnActions: false, // Disable three dots menu
          ...numericColumn,
          Cell: ({ cell }) => {
            const value = cell.getValue();
            const text = typeof value === 'number' ? value.toFixed(showRanks ? 1 : 3) : '';
            return <strong>{text}</strong>;
          },
          sortingFn: (rowA, rowB, columnId) => {
            const aValue = rowA.getValue(columnId);
            const bValue = rowB.getValue(columnId);
            
            // Always put empty/null/undefined values at the end
            if ((aValue === null || aValue === undefined || aValue === '') && (bValue === null || bValue === undefined || bValue === '')) {
              return 0; // Both empty, maintain order
            }
            if (aValue === null || aValue === undefined || aValue === '') {
              return 1; // A is empty, put it after B
            }
            if (bValue === null || bValue === undefined || bValue === '') {
              return -1; // B is empty, put it after A
            }
            
            // For numeric values
            const aNum = typeof aValue === 'number' ? aValue : parseFloat(aValue);
            const bNum = typeof bValue === 'number' ? bValue : parseFloat(bValue);
            
            if (isNaN(aNum) && isNaN(bNum)) return 0;
            if (isNaN(aNum)) return 1;
            if (isNaN(bNum)) return -1;
            
            return aNum - bNum;
          }
        }],
      });
    }

    // Debug: log column order

    const data = Object.entries(processedData).map(([gene, values]) => {
      const row = { gene };
      
      datasetColumns.forEach(dataset => {
        if (showRanks) {
          const rank = values[`${dataset}_rank`];
          const value = values[dataset];
          if (rank !== undefined && value !== undefined) {
            row[`${dataset}_display`] = `${rank}% (${typeof value === 'number' ? value.toFixed(3) : value})`;
          } else {
            row[`${dataset}_display`] = '';
          }
        } else {
          row[dataset] = values[dataset];
        }
      });
      
      if (hasAverage && values.average !== undefined) {
        row.average = values.average;
      }
      if (showRanks && values.average_rank !== undefined) {
        row.average_rank = values.average_rank;
      }
      
      return row;
    });

    return { columns, data };
  };

  // Get the appropriate data section based on selected tabs
  const getCurrentData = () => {
    if (!parsedData || !parsedData.datasets) {
      return {};
    }

    // Aggregate data from all datasets into comparison format
    const aggregatedData = {};
    const datasetIds = parsedData.datasets;

    datasetIds.forEach(datasetId => {
      const datasetData = parsedData[datasetId];
      if (!datasetData) return;

      let targetSection;
      if (selectedMainTab.value === 0) {
        // Perturbation Effects (Downstream Effects)
        if (selectedSubTab.value === 0) {
          // Downstream Targets - show genes affected by the perturbation
          targetSection = datasetData.perturbation_effects?.downstream;
        } else {
          // Correlation (Similar Perturbations) - show perturbations with similar effects
          targetSection = datasetData.perturbation_effects?.correlation;
        }
      } else {
        // Perturbed By (Upstream Regulators)
        if (selectedSubTab.value === 0) {
          // Upstream Regulators - show genes that regulate the target when perturbed
          targetSection = datasetData.perturbed_by?.upstream;
        } else {
          // Correlation (Similar Expressional Profile) - show genes with similar expression patterns
          targetSection = datasetData.perturbed_by?.correlation;
        }
      }

      // Aggregate the data, one row per gene: labels are joined on the
      // current symbol without guide suffix (ATF4 and ATF4_2, C7orf26 and
      // INTS15; utils/datasetJoin), guides of one gene are averaged.
      if (targetSection) {
        const merged = mergeLabelValues(Object.entries(targetSection), datasetData.renamed);
        Object.entries(merged.values).forEach(([gene, value]) => {
          if (!aggregatedData[gene]) {
            aggregatedData[gene] = {};
          }
          aggregatedData[gene][datasetId] = value;
        });
      }
    });

    return aggregatedData;
  };

  // The aggregated data, table rows and column definitions are memoised: they
  // are expensive (all genes x datasets, plus ranks) and, more importantly,
  // their identity drives the effects below. Rebuilding them on every render
  // used to restart the debounce/enrichment cycle once per second.
  const currentData = useMemo(
    () => getCurrentData(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parsedData, selectedMainTab.value, selectedSubTab.value]
  );
  // z scale of every dataset while the table shows z values (sub tab 0:
  // downstream targets / upstream regulators); null for correlations.
  const sectionScales = useMemo(() => {
    if (selectedSubTab.value !== 0 || !parsedData?.datasets) return null;
    const scales = {};
    parsedData.datasets.forEach((id) => {
      scales[id] = scaleFactorOf(parsedData[id]?.zScale);
    });
    return scales;
  }, [parsedData, selectedSubTab.value]);
  const tableData = useMemo(
    () => createTableData(currentData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentData, parsedData, selectedDatasets, minDatasets, showRanks, rankOrder, datasetName, sectionScales]
  );
  const datasetsWithData = useMemo(
    () => getDatasetsWithData(currentData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentData, parsedData]
  );
  const datasetFilterMax = Math.max(
    1,
    datasetsWithData.size || parsedData?.datasets?.length || 0
  );

  // Keep the table sorted by the column that exists in the current mode.
  useEffect(() => {
    setSorting(
      showRanks
        ? [{ id: 'average_rank', desc: false }]
        : [{ id: 'average', desc: true }]
    );
  }, [showRanks]);

  // Callback to handle filtered data changes from table. The lists are derived
  // from the "average" score, so the display order of the rows is irrelevant.
  const handleTableDataChange = useCallback((rows) => {
    const lists =
      !rows || rows.length === 0
        ? {}
        : buildTopBottomGeneLists(rows, COMPARISON_LIST_OPTIONS);
    // Keep the previous object when nothing changed so the enrichment panel
    // (and this component) do not re-render for identical lists.
    setCurrentGeneLists((prev) => (geneListsEqual(prev, lists) ? prev : lists));
  }, []);

  // Generate initial gene lists for enrichment
  const geneLists = useMemo(() => {
    if (!tableData.data || tableData.data.length === 0) return {};
    return buildTopBottomGeneLists(tableData.data, COMPARISON_LIST_OPTIONS);
  }, [tableData.data]);

  // Use current gene lists if available (from the filtered table), otherwise use initial
  const activeGeneLists = Object.keys(currentGeneLists).length > 0 ? currentGeneLists : geneLists;

  React.useEffect(() => {
    if (minDatasets > datasetFilterMax) {
      setMinDatasets(datasetFilterMax);
    }
  }, [datasetFilterMax, minDatasets]);
  
  // Debounced effect to update gene lists when table sorting/filtering changes
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    debounceTimerRef.current = setTimeout(() => {
      if (!tableData.data || tableData.data.length === 0) {
        handleTableDataChange([]);
        return;
      }

      // Apply filtering
      let filteredData = [...tableData.data];
      
      // Apply global filter
      if (globalFilter) {
        const lowerFilter = globalFilter.toLowerCase();
        filteredData = filteredData.filter(row => 
          Object.values(row).some(val => 
            String(val).toLowerCase().includes(lowerFilter)
          )
        );
      }
      
      // Apply column filters
      columnFilters.forEach(filter => {
        filteredData = filteredData.filter(row => {
          const cellValue = String(row[filter.id] || '').toLowerCase();
          const filterValue = String(filter.value || '').toLowerCase();
          return cellValue.includes(filterValue);
        });
      });
      
      // Generate gene lists from the filtered rows. Sorting is deliberately
      // ignored: Top/Bottom N always follow the score column.
      handleTableDataChange(filteredData);
    }, 1000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [columnFilters, globalFilter, tableData.data, handleTableDataChange]);

  // Datasets that failed (`errors`) and correlations that could not be
  // computed in a dataset (`warnings`: no precomputed table for the method,
  // no target found), as the API reported them
  const apiWarnings = useMemo(() => {
    const lines = [];
    const names = { pertCorr: "perturbation correlation", expCorr: "expression correlation" };
    Object.entries(parsedData?.errors || {}).forEach(([ds, message]) => lines.push(`${datasetName(ds)}: ${message}`));
    Object.entries(parsedData?.warnings || {}).forEach(([ds, parts]) => {
      Object.entries(parts || {}).forEach(([key, message]) => lines.push(`${datasetName(ds)}, ${names[key] || key}: ${message}`));
    });
    return lines;
  }, [parsedData, datasetName]);

  const minDatasetOptions = useMemo(
    () => Array.from({ length: datasetFilterMax }, (_, idx) => idx + 1),
    [datasetFilterMax]
  );

  if (!parsedData) {
    return <EmptyState title="No result to show" hint="Select a gene in the sidebar and press Compare datasets." />;
  }
  // An answer without the compared datasets is not a comparison (for example
  // an error object): say so instead of showing empty tables
  if (!Array.isArray(parsedData.datasets) || !parsedData.gene) {
    return (
      <Notice kind="danger" title="The comparison could not be read.">
        {parsedData.error || parsedData.message || "The server answered without the compared datasets."} Run it
        again, or choose another gene.
      </Notice>
    );
  }

  // Get description based on current selection
  const getDescription = () => {
    const gene = parsedData.gene;
    if (selectedMainTab.value === 0) {
      // Perturbation Effects (Downstream Effects)
      if (selectedSubTab.value === 0) {
        return `Genes regulated by ${gene} perturbation (downstream targets)`;
      } else {
        return `Which perturbations show similar effects to perturbation of ${gene}?`;
      }
    } else {
      // Perturbed By (Upstream Regulators)
      if (selectedSubTab.value === 0) {
        return `Genes that regulate ${gene} expression when perturbed (upstream regulators)`;
      } else {
        return `Expression of which genes show similar pattern to ${gene} expression upon perturbation of genome?`;
      }
    }
  };

  return (
    <div className={styles.container}>
      {geneTip && (
        <div className={styles.geneTip} style={{ left: geneTip.left, top: geneTip.top }} role="tooltip">
          <div className={styles.geneTipTitle}>
            {geneTip.symbol}
            {geneTip.info?.name ? ` (${geneTip.info.name})` : ""}
          </div>
          {geneTip.info?.description && <div className={styles.geneTipText}>{geneTip.info.description}</div>}
        </div>
      )}
      {apiWarnings.length > 0 && (
        <Notice kind="warning">
          {apiWarnings.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </Notice>
      )}

      <Tabs
        name="mainTabs"
        value={selectedMainTab}
        options={mainTabOptions}
        onChange={(evt) => {
          const { value, label } = evt.target;
          setSelectedMainTab({ value, label });
        }}
      />

      <Card bordered style={{ paddingTop: '0px' }}>
        <Tabs
          name="subTabs"
          value={selectedSubTab}
          options={subTabOptions}
          onChange={(evt) => {
            const { value, label } = evt.target;
            setSelectedSubTab({ value, label });
          }}
        />

        

        <Text muted style={{ marginBottom: '5px' }}>
          {getDescription()}
        </Text>

        

        {/* Controls for ranks and filtering */}
        <Flex justifyContent="space-between" alignItems="center" style={{ marginBottom: '10px', flexWrap: 'wrap', gap: '16px' }}>
          {/* Dataset filter */}
          <Flex alignItems="center" gap="8px">
            <Text size="small">Show genes in at least</Text>
            <select
              value={minDatasets}
              onChange={(e) => {
                const newValue = Number(e.target.value);
                setMinDatasets(newValue);
              }}
              className={styles.countSelect}
            >
              {minDatasetOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select> datasets.
          </Flex>

          {/* Toggle for showing ranks */}
          <Flex alignItems="center" gap="16px">
            <Flex alignItems="center" gap="8px">
              <Text size="small" title="Each gene's position in each dataset as a percentage of the genes that dataset measured (top 1 % = among the strongest), averaged over the datasets">Percentile average:</Text>
              <Toggle
                checked={showRanks}
                onChange={(e) => setShowRanks(e.target.checked)}
              />
            </Flex>
            
            {/* Rank order toggle - only show when ranks are enabled */}
            {showRanks && (
              <Flex alignItems="center" gap="8px">
                <Text size="small">Order:</Text>
                <ToolbarButton
                  onClick={() => setRankOrder(rankOrder === 'asc' ? 'desc' : 'asc')}
                  title={rankOrder === 'asc' ? 'Click to change to: High → Low (1st = highest)' : 'Click to change to: Low → High (1st = lowest)'}
                >
                  {rankOrder === 'asc' ? (
                    <>
                      <FaSortAmountUpAlt aria-hidden="true" />
                      <span>Low → High</span>
                    </>
                  ) : (
                    <>
                      <FaSortAmountDownAlt aria-hidden="true" />
                      <span>High → Low</span>
                    </>
                  )}
                </ToolbarButton>
              </Flex>
            )}
          </Flex>

          {/* Table exports */}
          <TableExportButtons rows={() => tableData.data} columns={exportColumns()} filename={exportName()} />
        </Flex>

        {tableData.data.length > 0 ? (
          <>
            <div>
              <MaterialReactTable
                columns={tableData.columns}
                data={tableData.data}
                {...TABLE_LOOK}
                enableSorting
                enableFilters
                enablePagination={false}  // Disable pagination in favor of virtualization
                enableRowVirtualization={true}  // Enable row virtualization
                enableColumnOrdering={false}  // Disable column reordering to maintain our order
                enableColumnDragging={false}  // Disable column dragging
                enableColumnActions={false}  // Hide column actions
                state={{
                  sorting,
                  columnFilters,
                  globalFilter,
                }}
                onSortingChange={setSorting}
                onColumnFiltersChange={setColumnFilters}
                onGlobalFilterChange={setGlobalFilter}
                initialState={{
                  density: "compact",
                  showGlobalFilter: true,
                  sorting: showRanks ? [{ id: 'average_rank', desc: false }] : [{ id: 'average', desc: true }],
                }}
              />
            </div>
            <Spacer height={16} />
            {activeGeneLists && Object.keys(activeGeneLists).length > 0 && (
              <>
                <Tabs
                  name="tabs-multidataset"
                  value={enrichmentTab}
                  options={tabOptions}
                  onChange={(evt) => {
                    const { value, label } = evt.target;
                    setEnrichmentTab({ value, label });
                  }}
                />

                {enrichmentTab.value === "gsea" ? (
                  <EnrichmentPanel genesets={activeGeneLists} />
                ) : (
                  <span> Will be available soon! </span>
                )}
              </>
            )}
          </>
        ) : (
          <EmptyState
            title="None of the selected datasets has this gene in this view"
            hint={
              apiWarnings.length > 0
                ? "See the warnings above for the datasets that could not be used."
                : `${parsedData.gene} was not perturbed or not measured in the selected datasets for this view, or no gene passes the minimum number of datasets.`
            }
          />
        )}
      </Card>

    
      
    </div>
  );
};

const SafeMultiDatasetComparison = withErrorBoundary(MultiDatasetComparison, {
  label: "Multi-dataset comparison",
  resetKeys: (props) => [props.data],
});

export { SafeMultiDatasetComparison as MultiDatasetComparison };
