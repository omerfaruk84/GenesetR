// Page furniture shared by the analysis pages: the page header, the sidebar
// as a drawer on phones, the run button labels, the demo links to Help and
// the one menu entry of the gene regulation page.
const { test, expect } = require("@playwright/test");
const { mockApi, watchErrors } = require("./mockApi");

const HEADERS = [
  { route: "/correlation", title: "Correlation", run: "Run correlation" },
  { route: "/dr", title: "Dimensionality reduction", run: "Run PCA" },
  { route: "/heatmap", title: "Heatmap", run: "Draw heatmap" },
  { route: "/genesignature", title: "Gene signature", run: "Score signature" },
  { route: "/deregulated-genes", title: "Deregulated genes", run: "Find deregulated genes" },
  { route: "/expressionanalyzer", title: "Expression analyzer", run: "Analyze expression" },
  { route: "/multidataset-comparison", title: "Multi-dataset comparison", run: "Compare datasets" },
  { route: "/pathfinder", title: "Path Explorer", run: "Find paths" },
  { route: "/gene-regulation", title: "Gene regulation", run: "Build network" },
  { route: "/gene-regulation-enhanced", title: "Gene regulation", run: "Build network" },
];

for (const { route, title, run } of HEADERS) {
  test(`${route}: one H1 with a short paragraph, run button "${run}", no video`, async ({ page }) => {
    await mockApi(page);
    const errors = watchErrors(page);
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator('[data-tour="run"] button').first()).toHaveText(run);
    // the 2023 demo videos are only on the Help page
    await expect(page.locator("video")).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(await errors()).toEqual([]);
  });
}

test("phone width: the sidebar starts closed and opens over the page", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockApi(page);
  await page.goto("/correlation");
  const heading = page.getByRole("heading", { level: 1, name: "Correlation" });
  await expect(heading).toBeVisible();
  // the page gets the width of the screen, not the 60 px beside an open sidebar
  expect((await page.locator("main, [class*='routeContent']").first().boundingBox()).width).toBeGreaterThan(300);
  const sidebar = page.locator("[data-sidebar-open]");
  await expect(sidebar).toHaveAttribute("data-sidebar-open", "false");
  await page.locator("[class*='toggleButton']").first().click();
  await expect(sidebar).toHaveAttribute("data-sidebar-open", "true");
  const run = page.locator('[data-tour="run"] button').first();
  await expect.poll(async () => (await run.boundingBox())?.width || 0).toBeGreaterThan(200);
  // the scrim closes it again
  // (the drawer covers the left of the scrim: click its uncovered right edge)
  await page.getByRole("button", { name: "Close the settings" }).click({ position: { x: 360, y: 300 } });
  await expect(sidebar).toHaveAttribute("data-sidebar-open", "false");
});

test("Watch a demo opens the module's video on the Help page, which loads nothing until played", async ({ page }) => {
  await mockApi(page);
  await page.goto("/heatmap");
  await page.getByRole("link", { name: "Watch a demo" }).click();
  await expect(page).toHaveURL(/\/about\?demo=Heatmap$/);
  await expect(page.getByRole("tab", { name: "Heatmap" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("video")).toHaveAttribute("preload", "none");
  await page.getByRole("tab", { name: "Path Explorer" }).click();
  await expect(page).toHaveURL(/demo=Path(\+|%20)Explorer/);
});

test("gene regulation: one menu entry; the page switches between one dataset and several", async ({ page }) => {
  await mockApi(page);
  await page.goto("/gene-regulation");
  await page.getByRole("button", { name: /Explore a gene$/ }).first().click();
  await expect(page.getByRole("menuitem", { name: /^Gene regulation/ })).toHaveCount(1);
  await page.keyboard.press("Escape");
  const modes = page.getByRole("navigation", { name: "Datasets" });
  await expect(modes.getByRole("link", { name: "One dataset" })).toHaveAttribute("aria-current", "page");
  await modes.getByRole("link", { name: "Several datasets combined" }).click();
  await expect(page).toHaveURL(/\/gene-regulation-enhanced$/);
  await expect(page.getByRole("navigation", { name: "Datasets" }).getByRole("link", { name: "Several datasets combined" })).toHaveAttribute(
    "aria-current",
    "page"
  );
});

test("the start page has no release pop-up and loads its images from the app folder", async ({ page }) => {
  await mockApi(page);
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "What does a gene do, and what controls it?" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const img of await page.locator("img").all()) {
    await expect.poll(() => img.evaluate((node) => node.complete && node.naturalWidth > 0)).toBe(true);
  }
  expect(await errors()).toEqual([]);
});
