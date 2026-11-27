import { expect, test } from "../fixtures";

test.describe("Homepage", () => {
  test("loads and lists today's launches", async ({ homePage, page }) => {
    const response = await homePage.goto();

    expect(response?.status()).toBeLessThan(400);
    await expect(page).toHaveTitle(/Product Hunt/i);
    await expect(homePage.productLinks.first()).toBeVisible();
    await expect.poll(() => homePage.productLinks.count()).toBeGreaterThanOrEqual(5);
  });

  test("renders the launch list on mobile without horizontal scrolling", { tag: "@mobile" }, async ({ homePage, page }) => {
    await homePage.goto();
    await expect(homePage.productLinks.first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
