// The symbol check of the sidebar gene-list box (components/genelist):
// aliases are offered as a replacement, renamed genes are accepted, genes outside
// the dataset and unknown names are reported, and nothing is called valid before
// the check has answered.
const { test, expect } = require("@playwright/test");
const { mockApi, watchErrors } = require("./mockApi");

// POST /api/v1/genes/resolve: approved symbol and every name of the gene.
// CHOP is an alias of DDIT3; RENAMEDATF4 stands for an older name of ATF4 (the
// dataset holds ATF4); OUTSIDEGENE1 is an approved symbol that no dataset perturbed.
const RESOLVE = {
  CHOP: { symbol: "DDIT3", names: ["DDIT3"] },
  RENAMEDATF4: { symbol: "ATF4", names: ["ATF4", "RENAMEDATF4"] },
  OUTSIDEGENE1: { symbol: "OUTSIDEGENE1", names: ["OUTSIDEGENE1"] },
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("genesetr.v2.releasePopup.dismissed.v1", "1");
    } catch (error) {
      // storage not available: the page still works
    }
  });
});

test("gene list box: aliases, renamed genes, genes outside the dataset and unknown names", async ({ page }) => {
  await mockApi(page);
  await page.route("**/api/v1/genes/resolve", async (route) => {
    // a little slower than the box, so the "checking" state can be seen
    await new Promise((resolve) => setTimeout(resolve, 400));
    const asked = JSON.parse(route.request().postData() || "{}").symbols || [];
    const symbols = {};
    const names = {};
    asked.forEach((name) => {
      if (RESOLVE[name]) {
        symbols[name] = RESOLVE[name].symbol;
        names[name] = RESOLVE[name].names;
      }
    });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ symbols, names, reference: true }) });
  });
  const errors = watchErrors(page);

  await page.goto('/correlation?correlation.selectedDatasets=["K562gwps"]');
  const list = page.locator("textarea").first();
  const status = page.locator("#geneBoxValidationStatus").first();

  await list.fill("ATF4\nCHOP\nRENAMEDATF4\nOUTSIDEGENE1\nNOTAGENE1");
  // No "valid" before the check has answered
  await expect(status).toContainText("Validating gene symbols");
  await expect(status).not.toContainText("All gene symbols are valid");

  await expect(status.getByRole("button", { name: /'CHOP' is a synonym for 'DDIT3'/ })).toBeVisible();
  await expect(status.getByRole("button", { name: /Could not find the gene symbol 'NOTAGENE1'/ })).toBeVisible();
  await expect(status).toContainText("Not perturbed (1)");
  await expect(status.getByRole("button", { name: /OUTSIDEGENE1/ })).toBeVisible();
  // the older name of a gene the dataset holds is accepted as typed
  await expect(status).not.toContainText("RENAMEDATF4");

  // Replace the alias, then remove the unknown name: whole entries only
  await status.getByRole("button", { name: /'CHOP' is a synonym/ }).click();
  await expect(list).toHaveValue("ATF4\nDDIT3\nRENAMEDATF4\nOUTSIDEGENE1\nNOTAGENE1");
  await expect(status.getByRole("button", { name: /Could not find the gene symbol 'NOTAGENE1'/ })).toBeVisible();
  await status.getByRole("button", { name: /Could not find the gene symbol 'NOTAGENE1'/ }).click();
  await status.getByRole("button", { name: /not perturbed in this dataset/ }).click();
  await expect(list).toHaveValue("ATF4\nDDIT3\nRENAMEDATF4");
  await expect(status).toContainText("All gene symbols are valid");
  expect(await errors()).toEqual([]);
});

test("gene list box: names the server could not check are not called invalid", async ({ page }) => {
  await mockApi(page);
  await page.route("**/api/v1/genes/resolve", (route) => route.fulfill({ status: 503, body: "" }));
  await page.goto('/correlation?correlation.selectedDatasets=["K562gwps"]');
  const list = page.locator("textarea").first();
  const status = page.locator("#geneBoxValidationStatus").first();

  await list.fill("ATF4\nNOTAGENE2");
  await expect(status).toContainText("Not checked (1)");
  await expect(status).not.toContainText("Invalid gene symbols");
});
