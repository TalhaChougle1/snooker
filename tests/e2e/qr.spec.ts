import { test, expect } from "@playwright/test";

test("public QR route rejects an unknown token", async ({ page }) => {
  await page.goto("/t/tampered-token");
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 15_000 });
});
