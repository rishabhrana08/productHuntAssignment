import { expect, test } from "../fixtures";

test.describe("Logged-out user", () => {
  // Read-only check: clicking upvote while logged out must ask for sign-in and must not
  // record anything. We never vote or post on the real site.
  test("is asked to sign in when trying to upvote", async ({ homePage, productPage }) => {
    await homePage.goto();
    await homePage.openFirstProduct();

    await expect(productPage.upvoteButton).toBeVisible();
    await expect(productPage.authModal).toBeHidden();

    // Retry only until the modal shows up. An early click can land before React hydrates,
    // and once the modal is open we must not click again (the overlay blocks it).
    await expect(async () => {
      await productPage.upvoteButton.click({ timeout: 2_000 });
      await expect(productPage.authModal).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });

    await expect(productPage.authModal).toContainText(/sign (in|up)|log in|continue with/i);
  });
});