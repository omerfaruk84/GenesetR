// The enrichment block of the analysis pages (components/local-enrichment):
// computed by the API (POST /api/v1/enrichment), never by Enrichr unless the
// user clicks "Open in Enrichr".
const { test, expect } = require("@playwright/test");
const { mockApi, watchErrors } = require("./mockApi");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("genesetr.v2.releasePopup.dismissed.v1", "1");
    } catch (error) {
      // storage not available: the pages still work
    }
  });
});

/** Opens a module, picks K562 where a dataset has to be ticked, loads the examples and runs. */
const runExample = async (page, route) => {
  const api = await mockApi(page);
  await page.goto(route);
  const run = page.locator('[data-tour="run"] button').first();
  await expect(run).toBeVisible();
  await page.waitForTimeout(800);
  const dataset = page.getByText("K562 Whole Genome", { exact: true }).first();
  if ((await dataset.count()) > 0 && (await run.isDisabled())) await dataset.click();
  const examples = page.locator('[data-tour="example"]');
  const count = await examples.count();
  for (let i = 0; i < count; i++) {
    if (!(await examples.nth(i).isVisible())) continue;
    await examples.nth(i).click({ timeout: 4000 }).catch(() => {});
    const item = page.getByRole("menuitem").first();
    if (await item.isVisible().catch(() => false)) await item.click();
  }
  await run.click();
  return api;
};

const enrichmentRequests = (api) => api.integratedRequests.filter((entry) => entry.path.startsWith("/api/v1/enrichment"));

for (const route of ["/genesignature", "/deregulated-genes", "/expressionanalyzer"]) {
  test(`${route}: the enrichment of the result comes from the API`, async ({ page }) => {
    const errors = watchErrors(page);
    const api = await runExample(page, route);
    const panel = page.getByTestId("enrichment-panel").first();
    await expect(panel).toBeVisible({ timeout: 20000 });
    // the fixture's answer (fixtures/enrichment_isr.json): sets named with their library
    await expect(panel.getByTestId("enrichment-table")).toContainText("mTORC1 Signaling");
    await expect(panel.getByTestId("enrichment-table")).toContainText("Hallmark");
    await expect(panel.getByTestId("enrichment-chart").locator("canvas").first()).toBeVisible();
    expect(enrichmentRequests(api).length).toBeGreaterThan(0);
    expect(enrichmentRequests(api)[0].body.genes.length).toBeGreaterThanOrEqual(3);
    // no gene list left the site
    expect(api.enrichr).toEqual([]);
    expect(await errors()).toEqual([]);
  });
}

test("libraries are chosen per block, the table filters, and Enrichr is only asked on a click", async ({ page, context }) => {
  const errors = watchErrors(page);
  const api = await runExample(page, "/genesignature");
  const panels = page.getByTestId("enrichment-panel");
  const panel = panels.first();
  await expect(panel.getByTestId("enrichment-table")).toContainText("mTORC1 Signaling");
  const requests = enrichmentRequests(api).length;

  // Hallmark off: its sets leave the table of this block only, without a new request
  const hallmark = panel.getByRole("button", { name: /^Hallmark \d+$/ });
  await expect(hallmark).toHaveAttribute("aria-pressed", "true");
  await hallmark.click();
  await expect(hallmark).toHaveAttribute("aria-pressed", "false");
  await expect(panel.getByTestId("enrichment-table")).not.toContainText("mTORC1 Signaling");
  if ((await panels.count()) > 1) {
    await expect(panels.nth(1).getByRole("button", { name: /^Hallmark \d+$/ })).toHaveAttribute("aria-pressed", "true");
  }
  await hallmark.click();
  expect(enrichmentRequests(api).length).toBe(requests);

  // one filter for the whole table: set name, library or gene
  const rows = panel.getByTestId("enrichment-table").locator("tbody tr");
  const before = await rows.count();
  await panel.getByRole("searchbox", { name: "Filter the enriched sets" }).fill("PHGDH");
  await expect.poll(() => rows.count()).toBeLessThan(before);
  await expect(rows.first()).toContainText("PHGDH");

  // Open in Enrichr: addList on the click, then a new tab with the result
  // (the new tab's page is answered here: nothing reaches the real service)
  const opened = [];
  await context.route(/maayanlab\.cloud\/Enrichr\/enrich/, (route) => {
    opened.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/html", body: "<title>Enrichr</title>" });
  });
  expect(api.enrichr).toEqual([]);
  const [popup] = await Promise.all([context.waitForEvent("page"), panel.getByRole("button", { name: "Open in Enrichr" }).click()]);
  await expect.poll(() => popup.url()).toContain("/Enrichr/enrich?dataset=abc");
  expect(api.enrichr.map((call) => call.path)).toEqual(["/Enrichr/addList"]);
  expect(api.enrichr[0].body).toContain('name="list"');
  expect(opened).toHaveLength(1);
  expect(await errors()).toEqual([]);
});
