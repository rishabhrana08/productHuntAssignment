import { expect, test } from "../fixtures";

test.describe("Leaderboard", () => {
  test("daily leaderboard for a recent day lists products", async ({ leaderboardPage }) => {
    // Two days back so the day is fully closed regardless of time zone.
    const day = new Date(Date.now() - 2 * 86_400_000);

    const response = await leaderboardPage.openDaily(day);

    expect(response?.status()).toBeLessThan(400);
    await expect(leaderboardPage.productLinks.first()).toBeVisible();
    await expect.poll(() => leaderboardPage.productLinks.count()).toBeGreaterThanOrEqual(3);
  });
});
