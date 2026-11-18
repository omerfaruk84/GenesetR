/**
 * @jest-environment node
 */
import {
  drugLabelsReadiness,
  drugLabelsStatus,
  isDrugList,
  primeDrugLabels,
  retryDrugLabels,
  safeEntityPagePath,
  setActiveDrugDatasets,
  splitDrugLabels,
} from "./drugLabels";
import { fetchDrugLabels } from "../store/api/drugs";

jest.mock("../store/api/drugs", () => ({ fetchDrugLabels: jest.fn() }));

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => setActiveDrugDatasets([]));

test("a failed load is recorded, not taken for 'no drugs', and can be retried", async () => {
  fetchDrugLabels.mockRejectedValueOnce(new Error("down"));
  expect(drugLabelsStatus("DRUGS_A")).toBe("loading");
  // while loading, a label of the active drug dataset cannot go to the gene page
  setActiveDrugDatasets(["DRUGS_A"]);
  expect(safeEntityPagePath("BORTEZOMIB")).toBeNull();
  await flush();
  expect(drugLabelsStatus("DRUGS_A")).toBe("failed");
  expect(drugLabelsReadiness()).toBe("failed");
  expect(safeEntityPagePath("BORTEZOMIB")).toBeNull();

  fetchDrugLabels.mockResolvedValueOnce({ BORTEZOMIB: { drugId: "BORTEZOMIB", name: "Bortezomib" } });
  retryDrugLabels();
  await flush();
  expect(drugLabelsReadiness()).toBe("ready");
  expect(safeEntityPagePath("BORTEZOMIB")).toMatch(/drug/);
  expect(safeEntityPagePath("TP53")).toMatch(/^\/gene\?symbol=TP53/);
});

test("without drug datasets in use genes link to the gene page at once", () => {
  expect(drugLabelsReadiness()).toBe("ready");
  expect(safeEntityPagePath("TP53")).toMatch(/^\/gene/);
});

test("mixed lists are split; isDrugList keeps its majority rule", () => {
  primeDrugLabels("DRUGS_B", { DASATINIB: { drugId: "DASATINIB" }, "DASATINIB-0.5UM": { drugId: "DASATINIB" } });
  const labels = ["DASATINIB", "dasatinib-0.5uM", "TP53", "MYC"];
  expect(splitDrugLabels(labels, "DRUGS_B")).toEqual({ drugs: ["DASATINIB", "dasatinib-0.5uM"], genes: ["TP53", "MYC"] });
  expect(isDrugList(labels, "DRUGS_B")).toBe(true);
});
