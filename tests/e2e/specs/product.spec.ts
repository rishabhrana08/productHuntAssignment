import { expect, test } from "../fixtures";

test.describe("Product page", () => {
  test("opening a launch from the homepage shows its product page", async ({ homePage, productPage, page }) => {
    await homePage.goto();
    await homePage.openFirstProduct();

    await expect(page).toHaveURL(/\/(posts|products)\//);
    await expect(productPage.heading).toBeVisible();
    await expect(productPage.heading).not.toBeEmpty();

    const name = (await productPage.heading.innerText()).trim();
    await expect(page).toHaveTitle(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  });

  test("an unknown product slug returns a 404 page", async ({ productPage }) => {
    const response = await productPage.openBySlug(`qa-does-not-exist-${Date.now()}`);

    expect(response?.status()).toBe(404);
    await expect(productPage.notFoundMessage).toBeVisible();
  });
});
