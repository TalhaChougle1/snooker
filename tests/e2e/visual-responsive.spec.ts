import { test, expect, Page } from "@playwright/test";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "docs", "screenshots");

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1024", width: 1024, height: 768 },
  { name: "768",  width: 768,  height: 1024 },
  { name: "390",  width: 390,  height: 844 },
];

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, innerWidth, overflowingElements } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflowingElements: Array.from(document.body.querySelectorAll("*"))
      .filter(element => !(element instanceof SVGElement))
      .map(element => {
        const rect = element.getBoundingClientRect();
        return {
          name: `${element.tagName.toLowerCase()}.${String(element.className).split(" ").slice(0, 3).join(".")}`,
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        };
      })
      .filter(element => element.right > window.innerWidth + 1 && element.left < window.innerWidth)
      .slice(0, 8),
  }));
  expect(scrollWidth, `${label} horizontal overflow: ${JSON.stringify(overflowingElements)}`).toBeLessThanOrEqual(innerWidth);
}

async function checkViewports(page: Page, label: string, screenshotPrefix?: string) {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await assertNoHorizontalOverflow(page, `${label}-${viewport.name}`);
    if (screenshotPrefix && ["1440", "390"].includes(viewport.name)) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${screenshotPrefix}-${viewport.name}.png`),
        fullPage: false,
      });
    }
  }
}

async function loginAs(page: Page, email: string, password: string, expectedUrlPart: string) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#login-password", password);
  await page.click('button[type="submit"]');
  await page.waitForURL(new RegExp(expectedUrlPart));
  await page.waitForLoadState("networkidle");
}

test("visual overhaul & responsive screenshots across all screens", async ({ page }) => {
  test.setTimeout(120_000);

  // 1. Login screen screenshots (1440 + 390)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".pool-background")).toHaveCount(1);
  await expect(page.locator(".pool-background__scrim")).toBeHidden();
  await assertNoHorizontalOverflow(page, "login-1440");
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, "login-1440.png"), fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(page, "login-390");
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, "login-390.png"), fullPage: false });

  // 2. Admin screens across all 4 viewports
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAs(page, "admin@acelounge.com", "Admin@123", "/admin");
  await expect(page.locator(".pool-background")).toHaveCount(1);
  await expect(page.locator(".pool-background__scrim")).toBeVisible();

  // Wait for dashboard data + chart
  await page.waitForSelector(".recharts-responsive-container");
  await page.waitForTimeout(400);

  // Check chart is not clipped on the right
  const chartCheck = await page.evaluate(() => {
    const card = document.querySelector(".recharts-responsive-container")?.closest(".glass");
    const svg = document.querySelector(".recharts-surface");
    if (!card || !svg) return { ok: false };
    const cRect = card.getBoundingClientRect();
    const sRect = svg.getBoundingClientRect();
    return {
      ok: sRect.right <= cRect.right + 2 && sRect.left >= cRect.left - 2 && sRect.width > 200,
    };
  });
  expect(chartCheck.ok, "Revenue chart fits cleanly inside card").toBe(true);

  // Toggle 30d chart and verify
  await page.getByRole("button", { name: "30d" }).click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, "admin-dashboard-30d-1440.png"), fullPage: false });
  await page.getByRole("button", { name: "7d" }).click();
  await page.waitForTimeout(300);

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await assertNoHorizontalOverflow(page, `admin-dashboard-${vp.name}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `admin-dashboard-${vp.name}.png`), fullPage: false });
  }

  // Activity Log
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/activity");
  await page.waitForLoadState("networkidle");
  await page.waitForSelector("table tbody tr");
  await expect(page.locator("table tbody")).toContainText("Reception PC");
  const activityDetails = await page.locator("table tbody tr td:nth-child(3)").allTextContents();
  expect(activityDetails.length).toBeGreaterThan(0);
  expect(activityDetails.every(detail => detail.trim().length > 0), "Every activity row has a detail").toBe(true);
  await checkViewports(page, "admin-activity", "admin-activity");

  // Credit Ledger
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/credit-ledger");
  await page.waitForLoadState("networkidle");
  await page.waitForSelector("table tbody tr");
  await expect(page.locator("table tbody")).toContainText("Near limit");
  const ledgerDates = await page.locator("table tbody tr td:last-child div:nth-child(2)").allTextContents();
  expect(new Set(ledgerDates).size, "Credit entries have distinct dates and times").toBe(ledgerDates.length);
  await checkViewports(page, "admin-credit-ledger", "admin-credit-ledger");

  // Settings (check tabs + sticky save bar)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/settings");
  await page.waitForLoadState("networkidle");
  for (const tabName of ["Rates", "Timing", "Credit & Booking", "Memberships", "Staff", "Tables"]) {
    await expect(page.getByRole("tab", { name: tabName })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Timing" }).click();
  await expect(page.getByLabel("Happy Hour Start Minute")).toBeVisible();
  await expect(page.getByLabel("Happy Hour End Minute")).toBeVisible();
  await checkViewports(page, "admin-settings", "admin-settings");

  const alignedPageLeftEdges: number[] = [];
  for (const route of ["/admin", "/admin/activity", "/admin/credit-ledger", "/admin/settings"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const container = await page.locator("main > div").first().boundingBox();
    expect(container, `Page container exists on ${route}`).not.toBeNull();
    if (container) alignedPageLeftEdges.push(container.x);
  }
  expect(
    Math.max(...alignedPageLeftEdges) - Math.min(...alignedPageLeftEdges),
    "Dashboard, Activity, Credit Ledger, and Settings share a content start",
  ).toBeLessThanOrEqual(1);

  // New Admin sidebar pages
  for (const sub of ["tables", "customers", "bookings", "memberships", "staff"]) {
    await page.goto(`/admin/${sub}`);
    await page.waitForLoadState("networkidle");
    await page.setViewportSize({ width: 1440, height: 900 });
    const container = await page.locator("main > div").first().boundingBox();
    expect(container, `Page container exists on /admin/${sub}`).not.toBeNull();
    await checkViewports(page, `admin-${sub}`, `admin-${sub}`);
  }

  await page.goto("/admin/subscription");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Growth Plan", { exact: true })).toBeVisible();
  await checkViewports(page, "admin-subscription", "admin-subscription");

  // 3. Reception screen (logged in as Staff Rahul Kumar)
  await loginAs(page, "staff1@acelounge.com", "Staff@123", "/reception");
  await expect(page.locator(".pool-background")).toHaveCount(1);
  await expect(page.locator(".pool-background__scrim")).toBeVisible();
  await expect(page.locator("h1")).toContainText("Rahul Kumar");
  await expect(page.getByRole("link", { name: /Switch staff/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Logout/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Check-in/i })).toBeVisible();

  await checkViewports(page, "reception", "reception");
  for (const route of ["/reception/bookings", "/reception/customers"]) {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await checkViewports(page, route.replace(/\//g, "-").replace(/^-/, "reception"));
  }
  const customerDetailHref = await page.locator('a[href^="/reception/customers/"]').first().getAttribute("href");
  if (customerDetailHref) {
    await page.goto(customerDetailHref);
    await page.waitForLoadState("networkidle");
    await checkViewports(page, "reception-customer-detail", "reception-customer-detail");
  }
  await page.goto("/reception/switch");
  await page.waitForLoadState("networkidle");
  await checkViewports(page, "reception-switch", "reception-switch");

  // 4. Table Display screen (public)
  await page.goto("/reception");
  await page.waitForLoadState("networkidle");
  await page.setViewportSize({ width: 1440, height: 900 });
  const sessionHref = await page.locator('a[href^="/reception/session/"]').first().getAttribute("href");
  if (sessionHref) {
    await page.goto(sessionHref);
    await page.waitForLoadState("networkidle");
    await checkViewports(page, "reception-session", "reception-session");
    await page.goto("/reception");
    await page.waitForLoadState("networkidle");
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  const displayHref = await page.locator('a[href^="/display/"]').first().getAttribute("href");
  if (displayHref) {
    await page.goto(displayHref);
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".table-display-page")).toBeVisible();
    await expect(page.locator(".pool-background__scrim")).toBeHidden();
    await checkViewports(page, "display", "display");
  }

  // 5. Customer Portal (logged in as George Mathew — Premium, near limit)
  await loginAs(page, "george@example.com", "Customer@123", "/portal");
  await checkViewports(page, "portal", "portal");
  await page.goto("/portal/book");
  await page.waitForLoadState("networkidle");
  await checkViewports(page, "portal-book", "portal-book");
});
