import { expect, test } from "@playwright/test";

test("the dashboard shell can change language and appearance", async ({ page }) => {
  await page.goto("/_press");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByLabel("English")).toBeChecked();
  await page.getByLabel("Bahasa Indonesia").check();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1, name: "Dasbor" })).toBeVisible();
  await page.getByLabel("Gelap").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the public page still ships no React", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  const html = await response?.text();
  expect(html).not.toMatch(/react|astro-island|_astro\/.*\.js/i);
});

test("a phone can open the dashboard menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/_press");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
});
