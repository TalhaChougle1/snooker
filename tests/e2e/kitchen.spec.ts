import { test, expect } from "@playwright/test";

test("Kitchen login reaches Live Orders and cannot access admin", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("kitchen@acelounge.com");
  await page.getByRole("textbox", { name: "Password" }).fill("Staff@123");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/kitchen$/, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Live Orders", exact: true })).toBeVisible();
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin$/);
});
