// Every page of the navigation has a guided tour: it starts from "Show me
// how" on the page, points at parts that are on the page, and ends with Done.
const { test, expect } = require("@playwright/test");
const { mockApi, watchErrors } = require("./mockApi");

// route, steps, and the steps that point at a part of the page (the others
// are shown centred: they describe what is further down or on another tab)
const TOURS = [
  ["/gene", 6, 6],
  ["/drug", 4, 3],
  ["/gene-regulation", 6, 6],
  ["/expressionanalyzer", 6, 6],
  ["/cell-cycle", 3, 3],
  ["/integrated", 6, 5],
  ["/atlas", 5, 4],
  ["/screen", 4, 4],
  ["/correlation", 8, 8],
  ["/dr", 8, 8],
  ["/heatmap", 8, 8],
  ["/genesignature", 6, 6],
  ["/deregulated-genes", 8, 8],
  ["/tf-regulators", 4, 3],
  ["/genelists", 4, 2],
  ["/multidataset-comparison", 5, 5],
  ["/datasets", 3, 3],
  ["/pathfinder", 8, 8],
  ["/interactions", 4, 4],
  ["/project-signature", 4, 4],
  ["/upload-dataset", 4, 3],
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("genesetr.v2.releasePopup.dismissed.v1", "1");
    } catch (error) {
      // storage not available: the pages still work
    }
  });
});

for (const [route, steps, pointed] of TOURS) {
  test(`${route}: the tour has ${steps} steps and points at ${pointed} parts of the page`, async ({ page }) => {
    await mockApi(page);
    const errors = watchErrors(page);
    await page.goto(route);
    await page.getByTestId("tour-link").first().click();
    const dialog = page.getByRole("dialog", { name: /^Tour, step/ });
    await expect(dialog).toBeVisible();
    let count = 0;
    let highlighted = 0;
    const missing = [];
    for (;;) {
      count += 1;
      await expect(dialog).toHaveAttribute("aria-label", new RegExp(`^Tour, step ${count} of ${steps}$`));
      const spot = dialog.locator('[class*="spotlight"]');
      const found = await spot.waitFor({ state: "visible", timeout: 2500 }).then(() => true, () => false);
      if (found) highlighted += 1;
      else missing.push(await dialog.getByRole("heading").innerText());
      const next = dialog.getByRole("button", { name: "Next" });
      if ((await next.count()) === 0) break;
      await next.click();
    }
    expect({ count, highlighted, missing: highlighted === pointed ? [] : missing }).toEqual({ count: steps, highlighted: pointed, missing: [] });
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await errors()).toEqual([]);
  });
}

test("every page of the menu has a tour in Help", async ({ page }) => {
  await mockApi(page);
  await page.goto("/about?section=tours");
  await expect(page.getByTestId("help-tours").getByRole("button", { name: "Start" })).toHaveCount(TOURS.length + 1);
});
