import { test, expect, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "docs", "screenshots");
const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
];

async function loginAs(page: Page, email: string, password: string, expectedUrlPart: string) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#login-password", password);
  await page.click('button[type="submit"]');
  await page.waitForURL(new RegExp(expectedUrlPart));
  await page.waitForLoadState("networkidle");
}

async function assertReadable(page: Page, label: string) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();

    expect(
      results.violations,
      `${label} ${viewport.name}px has ${results.violations.length} accessibility violations`,
    ).toEqual([]);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${label}-${viewport.name}-readability.png`),
      fullPage: false,
    });
  }
}

test("main pages pass axe and responsive readability checks", async ({ page }) => {
  test.setTimeout(180_000);
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  await page.goto("/login");
  await page.evaluate(() => window.localStorage.setItem("ace-background-intensity", "subtle"));
  await page.reload();
  await assertReadable(page, "login");

  await loginAs(page, "admin@acelounge.com", "Admin@123", "/admin");
  await assertReadable(page, "admin");

  await page.goto("/admin/settings");
  await page.waitForLoadState("networkidle");
  await assertReadable(page, "admin-settings");

  await loginAs(page, "staff1@acelounge.com", "Staff@123", "/reception");
  await assertReadable(page, "reception");

  await loginAs(page, "george@example.com", "Customer@123", "/portal");
  await assertReadable(page, "portal");
});
