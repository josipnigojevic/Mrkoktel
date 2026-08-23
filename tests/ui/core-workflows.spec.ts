import { expect, test } from "@playwright/test";

test("discovers the library from the editorial home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Every good drink has a reason." })).toBeVisible();
  await expect(page.getByText("runtime AI dependencies")).toBeVisible();
  await page.getByRole("link", { name: /browse the canon/i }).click();
  await expect(page).toHaveURL(/\/cocktails$/);
  await expect(page.getByRole("heading", { name: /cocktails, with their structure intact/i })).toBeVisible();

  const search = page.getByLabel("Search the cocktail library");
  await search.fill("Daiquiri");
  await expect(page.getByRole("heading", { name: "Daiquiri", exact: true })).toBeVisible();
});

test("generates, scales, locks, and rebalances a deterministic recipe", async ({ page }) => {
  await page.goto("/create");
  await expect(page.getByRole("heading", { name: "Design controls" })).toBeVisible();
  await page.getByLabel("Reproducible seed").fill("playwright-regression-01");
  await page.getByRole("button", { name: "Generate cocktail" }).click();
  await expect(page.getByText("02 / Generated recipe")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/confidence/i).first()).toBeVisible();
  await expect(page.getByText(/No prompt, model or AI service/i)).toBeVisible();

  const firstQuantity = page.locator(".generated-components li").first().locator("strong");
  const fullQuantity = await firstQuantity.textContent();
  await page.getByRole("button", { name: "Test" }).click();
  await expect(firstQuantity).not.toHaveText(fullQuantity ?? "");
  await page.getByRole("button", { name: "ml" }).click();

  await page.getByRole("button", { name: /^Lock / }).first().click();
  await expect(page.getByRole("button", { name: /Regenerate with 1 locked/i })).toBeVisible();
  await page.getByRole("button", { name: "Drier" }).click();
  await expect(page.getByText("02 / Generated recipe")).toBeVisible({ timeout: 20_000 });
  await page.getByText("Open complete decision trace").click();
  await expect(page.getByText(/Candidate search:/)).toBeVisible();
});

test("persists bar inventory and carries it into the design bench", async ({ page }) => {
  await page.goto("/bar");
  await page.getByLabel("Filter inventory ingredients").fill("Fresh lime juice");
  const engineIngredient = page.getByLabel("Fresh lime juice", { exact: true });
  await page.locator(".inventory-list label").filter({ has: engineIngredient }).click();
  await expect(page.getByText("1 ingredients on hand")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 ingredients on hand")).toBeVisible();
  await page.getByRole("link", { name: /Generate from my bar/i }).click();
  await expect(page).toHaveURL(/\/create\?available=/);
  await expect(page.getByText(/1 recognized engine ingredients/)).toBeVisible();
});

test("mobile navigation remains keyboard and touch operable", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile project only");
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open navigation" });
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  await page.getByRole("link", { name: "Ingredients" }).click();
  await expect(page).toHaveURL(/\/ingredients$/);
});
