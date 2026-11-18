/**
 * @jest-environment node
 */
jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("../store", () => ({ store: { dispatch: jest.fn(), getState: () => ({}) } }));
jest.mock("../results", () => ({ progressUpdateReceived: jest.fn() }));
jest.mock("../safeIdb", () => ({ get: jest.fn(), set: jest.fn(), del: jest.fn() }));
jest.mock("./websocket", () => ({
  waitForTaskCompletion: jest.fn(),
  cancelTask: jest.fn(),
  isTaskCancelledError: () => false,
}));
jest.mock("../settings/gene-regulation-core-settings", () => ({
  cleanWeight: (value) => value,
  networkRequestParams: () => ({}),
}));

const { drTargetListParam } = require("./index");

const tenGenes = Array.from({ length: 10 }, (_, i) => `G${i}`).join("\n");

test("a gene subset of 10 or more genes is sent", () => {
  expect(drTargetListParam({ targetGeneList: tenGenes, cellLine: { id: "K562gwps" } })).toEqual({
    targetList: Array.from({ length: 10 }, (_, i) => `G${i}`).join(";"),
  });
});

test("shorter lists are not sent", () => {
  expect(drTargetListParam({ targetGeneList: "A B C", cellLine: { id: "K562gwps" } })).toEqual({});
});

test("a DR result never takes a gene subset", () => {
  expect(
    drTargetListParam({ targetGeneList: tenGenes, cellLine: { id: "task-id", isDrResult: true } })
  ).toEqual({});
});
