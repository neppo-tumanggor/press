import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { signInAsAdmin } from "./auth-helper.ts";

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
}

test("the dashboard meets WCAG 2.2 AA in light mode", async ({ page }) => {
  await signInAsAdmin(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/_press");
  await page.getByLabel("Light").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expectNoViolations(page);
});

test("the dashboard meets WCAG 2.2 AA in dark mode", async ({ page }) => {
  await signInAsAdmin(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/_press");
  await page.getByLabel("Dark").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectNoViolations(page);
});

test("email settings meets WCAG 2.2 AA in light mode", async ({ page }) => {
  await signInAsAdmin(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/_press/settings/email");
  await expect(page.getByRole("button", { name: "Save settings" })).toBeVisible();
  await page.getByLabel("Light").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expectNoViolations(page);
});

test("email settings meets WCAG 2.2 AA in dark mode", async ({ page }) => {
  await signInAsAdmin(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/_press/settings/email");
  await expect(page.getByRole("button", { name: "Save settings" })).toBeVisible();
  await page.getByLabel("Dark").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectNoViolations(page);
});

test("login and users pages meet WCAG 2.2 AA in light and dark mode", async ({ page }) => {
  await signInAsAdmin(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/_press/users");
  await expect(page.getByText("E2E Admin")).toBeVisible();
  await page.getByLabel("Light").check();
  await expectNoViolations(page);
  await page.getByLabel("Dark").check();
  await expectNoViolations(page);

  await page.goto("/_press/roles");
  await expect(page.getByRole("heading", { level: 1, name: "Roles" })).toBeVisible();
  await page.getByLabel("Light").check();
  await expectNoViolations(page);
  await page.getByLabel("Dark").check();
  await expectNoViolations(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/_press\/login$/);
  await page.getByLabel("Light").check();
  await expectNoViolations(page);
  await page.getByLabel("Dark").check();
  await expectNoViolations(page);
});

test("profile and security settings meet WCAG 2.2 AA in light and dark mode", async ({ page }) => {
  await signInAsAdmin(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/_press/profile");
  await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
  await expect(page.getByText("Two-step verification is off.")).toBeVisible();
  await page.getByLabel("Light").check();
  await expectNoViolations(page);
  await page.getByLabel("Dark").check();
  await expectNoViolations(page);

  await page.goto("/_press/settings/security");
  await expect(page.getByRole("heading", { level: 1, name: "Security settings" })).toBeVisible();
  await page.getByLabel("Light").check();
  await expectNoViolations(page);
  await page.getByLabel("Dark").check();
  await expectNoViolations(page);
});
