import { expect, test } from "../fixtures";

test.describe("Search", () => {
  test("searching for a well-known product returns it as the top result", async ({ homePage, searchPage, page }) => {
    await homePage.goto();
    await homePage.search("Notion");

    await expect(page).toHaveURL(/search.*q=Notion/i);
    await expect(searchPage.resultNamed("Notion")).toBeVisible();
    // Relevance check: an exact name match should rank first, ahead of "NotionApps", "Notion VIP" etc.
    await expect(searchPage.results.first().getByRole("img", { name: "Notion", exact: true })).toBeVisible();
  });

  test("a search with no matches shows an empty state", async ({ homePage, searchPage }) => {
    await homePage.goto();
    await homePage.search(`zzqx${Date.now()}`);

    // Wait for the empty state first; asserting a count of 0 straight away would pass before results load.
    await expect(searchPage.emptyState).toBeVisible();
    await expect(searchPage.results).toHaveCount(0);
  });
});