import { expect, test } from "@playwright/test";
import { signInAsAdmin } from "./auth-helper.ts";

test("the dashboard shell can change language and appearance", async ({ page }) => {
  await signInAsAdmin(page);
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

test("the dashboard reminds an admin without two-step verification and links to the profile", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto("/_press");
  await expect(page.getByText("Protect your admin account")).toBeVisible();
  await page.getByRole("link", { name: "Set up two-step verification" }).click();
  await expect(page).toHaveURL(/\/_press\/profile$/);
  await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
});

test("the public page still ships no React", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  const html = await response?.text();
  expect(html).not.toMatch(/react|astro-island|_astro\/.*\.js/i);
});

test("a phone can open the dashboard menu", async ({ page }) => {
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/_press");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
});

test("email settings can be saved without exposing the password and queue a test email", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto("/_press/settings/email");
  await expect(page.getByRole("heading", { level: 1, name: "Email settings" })).toBeVisible();
  await expect(page.getByText("No emails have been sent yet.")).toBeVisible();

  await page.getByLabel("Host").fill("127.0.0.1");
  await page.getByLabel("Port").fill("2525");
  await page.getByLabel("Encryption").selectOption("none");
  await page.getByLabel("Password").fill("top-secret-pass");
  await page.getByLabel("From address").fill("site@example.com");
  await page.getByRole("button", { name: "Save settings" }).click();

  await expect(page.getByText("Email settings saved.")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  await expect(page.getByText("A password is saved. Leave blank to keep it.")).toBeVisible();

  await page.getByLabel("Recipient address").fill("admin@example.com");
  await page.getByRole("button", { name: "Send test email" }).click();
  await expect(page.getByText("Test email queued.")).toBeVisible();
});

test("unauthenticated dashboard redirects to login, sign-out revokes access, and users page protects last admin", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto("/_press/users");
  await expect(page.getByRole("heading", { level: 1, name: "Users" })).toBeVisible();
  await expect(page.getByText("E2E Admin")).toBeVisible();

  await page.getByRole("button", { name: "Disable" }).first().click();
  await expect(page.getByText("At least one active admin must remain.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/_press\/login$/);

  await page.goto("/_press");
  await expect(page).toHaveURL(/\/_press\/login$/);
});

test("admin can create a custom role and see it in the invite choices", async ({ page }) => {
  await signInAsAdmin(page);
  await page.goto("/_press/roles");
  await expect(page.getByRole("heading", { level: 1, name: "Roles" })).toBeVisible();
  await page.getByLabel("Role name").fill("Reviewer");
  await page.getByRole("checkbox", { name: "Write own content" }).check();
  await page.getByRole("button", { name: "Create role" }).click();
  await expect(page.getByText("Role saved.")).toBeVisible();
  await expect(page.getByText("Reviewer")).toBeVisible();

  await page.goto("/_press/users");
  await expect(page.locator("#invite-role").locator("option", { hasText: "Reviewer" })).toHaveCount(
    1,
  );
});
