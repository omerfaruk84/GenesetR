/**
 * @jest-environment node
 */
import { parseImportedList } from "./index";

// The page's UI libraries are ES modules Jest does not transform; the parser needs none of them
jest.mock("@oliasoft-open-source/react-ui-library", () => ({ toast: () => {} }));
jest.mock("@upsetjs/react", () => ({ extractCombinations: () => ({ sets: [], combinations: [] }) }));
jest.mock("../ui", () => ({ EmptyState: () => null, ModuleIntro: () => null }));
jest.mock("../error-boundary", () => ({ withErrorBoundary: (c) => c }));
jest.mock("./list-library", () => ({ __esModule: true, default: () => null, MAX_COMPARED: 6 }));
jest.mock("./list-editor", () => ({ __esModule: true, default: () => null }));
jest.mock("./overlap-plots", () => ({ __esModule: true, default: () => null, COMBINATION_TYPES: [] }));
jest.mock("./similarity-matrix", () => ({ __esModule: true, default: () => null }));
jest.mock("./selection-panel", () => ({ __esModule: true, default: () => null }));
jest.mock("./membership-table", () => ({ __esModule: true, default: () => null }));
jest.mock("../../utils/theme", () => ({ usePalette: () => ({}) }));
jest.mock("../../utils/drugLabels", () => ({ isDrugList: () => false }));
jest.mock("../../utils/workspace", () => ({}));
jest.mock("../../store/settings/genelist-compare-settings", () => ({ genelistcompareSettingsChanged: () => ({}) }));

describe("parseImportedList", () => {
  test("new lines and commas: every cell is a gene", () => {
    expect(parseImportedList("TP53, MYC, KRAS\nEGFR, BRAF")).toEqual(["TP53", "MYC", "KRAS", "EGFR", "BRAF"]);
    expect(parseImportedList("TP53\tMYC\nKRAS;EGFR")).toEqual(["TP53", "MYC", "KRAS", "EGFR"]);
  });

  test("quotes are stripped and header cells dropped", () => {
    expect(parseImportedList('"GENE"\n"TP53"\n"MYC"')).toEqual(["TP53", "MYC"]);
    // R write.csv of a vector: row numbers and an "x" header
    expect(parseImportedList('"","x"\n"1","TP53"\n"2","MYC"')).toEqual(["TP53", "MYC"]);
    expect(parseImportedList("symbol\nhla-a\nMT-CO1\nTP53\ntp53")).toEqual(["HLA-A", "MT-CO1", "TP53"]);
  });

  test("a table with values keeps the gene column only", () => {
    expect(parseImportedList("gene,logFC,padj\nATF4,2.1,0.001\nDDIT3,-1.5,0.01")).toEqual(["ATF4", "DDIT3"]);
  });
});
