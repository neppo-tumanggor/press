import { expect, test } from "@playwright/test";

test("the built application serves the placeholder page", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Press" })).toBeVisible();
});
