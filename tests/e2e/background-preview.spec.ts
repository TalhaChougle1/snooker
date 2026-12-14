import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "docs", "screenshots");

test("standalone background preview uses the exact supplied pool image", async ({ page }) => {
  test.setTimeout(60_000);
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const imageResponse = await page.request.get("/pool-table-background.png");
  expect(imageResponse.ok()).toBe(true);
  expect(imageResponse.headers()["content-type"]).toContain("image/png");

  const viewports = [
    { name: "1440", width: 1440, height: 900, position: "50% 50%" },
    { name: "1920", width: 1920, height: 1080, position: "50% 50%" },
    { name: "390", width: 390, height: 844, position: "70% 50%" },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/dev/background");
    const background = page.locator(".pool-background");
    const image = page.locator(".pool-background__image");

    await expect(background).toHaveCount(1);
    await expect(background).toBeVisible();
    await expect(background).toHaveAttribute("aria-hidden", "true");
    await expect(image).toHaveAttribute("data-background-src", "/pool-table-background.png");
    await expect(page.locator(".snooker-background")).toHaveCount(0);
    await expect(page.locator(".pool-background__scrim")).toBeHidden();

    const imageStyle = await image.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundImage: style.backgroundImage,
        backgroundSize: style.backgroundSize,
        backgroundPosition: style.backgroundPosition,
      };
    });
    expect(imageStyle.backgroundImage).toContain("pool-table-background.png");
    expect(imageStyle.backgroundSize).toBe("cover");
    expect(imageStyle.backgroundPosition).toBe(viewport.position);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `pool-background-preview-${viewport.name}.png`),
      fullPage: false,
    });
  }

  await page.goto("/login");
  await expect(page.locator(".pool-background")).toHaveCount(1);
  await expect(page.locator(".pool-background__scrim")).toBeHidden();
});
