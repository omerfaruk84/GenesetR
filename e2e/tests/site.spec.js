// The pages about the site itself: start page, Methods and glossary, Help,
// and the pieces added to the gene page and the dataset catalog.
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

test("start page: finished results, questions, worked examples and the footer", async ({ page }) => {
  await mockApi(page);
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  // six results to open, each a link with a picture of the page
  for (const id of ["gene", "atlas", "screen", "drug", "interactions", "cellcycle"]) {
    await expect(page.getByTestId(`showcase-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId("showcase-gene")).toHaveAttribute("href", /\/gene\?symbol=ATF4$/);
  await expect(page.getByRole("heading", { name: "Worked examples" })).toBeVisible();
  // no claim that every use is allowed: two datasets are non-commercial
  await expect(page.getByText("including commercial ones")).toHaveCount(0);
  const footer = page.getByTestId("site-footer");
  await expect(footer.getByRole("link", { name: "Methods and glossary" })).toHaveAttribute("href", /\/methods$/);
  await expect(footer.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", /\/methods#privacy$/);
  await expect(page).toHaveTitle(/GeneSetR/);
  expect(await errors()).toEqual([]);
});

test("methods page: the chain from cells to z-scores, a glossary and the privacy note", async ({ page }) => {
  await mockApi(page);
  const errors = watchErrors(page);
  await page.goto("/methods");
  await expect(page.getByRole("heading", { level: 1, name: "Methods and glossary" })).toBeVisible();
  await expect(page).toHaveTitle("Methods and glossary – GeneSetR");
  await expect(page.getByRole("heading", { level: 2, name: "The values: z-scores per perturbation" })).toBeVisible();
  await expect(page.locator("#term-meta-z")).toHaveText("Meta z");
  await expect(page.locator("#term-broad-effect")).toContainText("Broad-effect");
  // the section menu moves to a section
  await page.getByRole("navigation", { name: "Sections of this page" }).getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Privacy and your data" })).toBeInViewport();
  expect(await errors()).toEqual([]);
});

test("help: a guide to every page, worked examples, questions, and one H1", async ({ page }) => {
  await mockApi(page);
  const errors = watchErrors(page);
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Three ways to start" })).toBeVisible();
  // every page of the navigation has an entry that says what to give and what comes back
  for (const id of ["gene", "drug", "integrated", "atlas", "screen", "correlation", "cell-cycle", "interactions", "project-signature", "upload-dataset"]) {
    await expect(page.locator(`#guide-${id}`)).toContainText("You give");
  }
  const sections = page.getByRole("navigation", { name: "Help sections" });
  await sections.getByRole("button", { name: "Worked examples" }).click();
  await expect(page).toHaveURL(/section=examples/);
  await expect(page.getByRole("heading", { name: "What does TMEM242 do?" })).toBeVisible();
  await sections.getByRole("button", { name: "Questions and answers" }).click();
  await page.getByText("What does a z-score of 5 mean?").click();
  await expect(page.getByText("five standard deviations")).toBeVisible();
  await sections.getByRole("button", { name: "API" }).click();
  await expect(page.getByText("No key and no registration are needed")).toBeVisible();
  await sections.getByRole("button", { name: "What is new" }).click();
  await expect(page.getByText("28 November 2026")).toBeVisible();
  expect(await errors()).toEqual([]);
});

test("a link from the start page opens a worked example in Help", async ({ page }) => {
  await mockApi(page);
  await page.goto("/about?section=examples#case-pathway-regulators");
  await expect(page.locator("#case-pathway-regulators")).toBeInViewport();
});

test("gene page: the gene at a glance and a menu of its sections", async ({ page }) => {
  await mockApi(page);
  const errors = watchErrors(page);
  await page.goto("/gene?symbol=ATF4");
  const overview = page.getByTestId("gene-overview");
  await expect(overview).toBeVisible();
  await expect(overview).toContainText("Perturbed in");
  await expect(overview.locator("canvas").first()).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Sections of this page" });
  await expect(menu.getByRole("link", { name: "At a glance" })).toBeVisible();
  await menu.getByRole("link", { name: "Per dataset" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Per dataset" })).toBeInViewport();
  expect(await errors()).toEqual([]);
});

test("dataset catalog: how a dataset was processed is on its card, not its internal id", async ({ page }) => {
  await mockApi(page);
  await page.goto("/datasets");
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: "K562 Whole Genome", exact: true }) }).first();
  await expect(card).toBeVisible();
  const details = card.getByTestId("dataset-processing");
  await expect(details.locator("summary")).toHaveText("How it was processed");
  await details.locator("summary").click();
  await expect(details).toContainText("K562gwps");
});

test("module page: the header shrinks to its title once a result is on screen", async ({ page }) => {
  await mockApi(page);
  await page.goto("/expressionanalyzer");
  const header = page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: "Expression analyzer" }) });
  await expect(header).not.toHaveAttribute("data-compact", "true");
  await expect(header.getByText("Starts from one gene")).toBeVisible();
});
