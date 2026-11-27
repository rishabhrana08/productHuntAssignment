import { test as base } from "@playwright/test";
import { HomePage } from "./pages/HomePage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { ProductPage } from "./pages/ProductPage";
import { SearchPage } from "./pages/SearchPage";

type Pages = {
  homePage: HomePage;
  productPage: ProductPage;
  searchPage: SearchPage;
  leaderboardPage: LeaderboardPage;
};

// Third-party trackers add noise and time, and have nothing to do with what we test.
const BLOCKED_HOSTS = /(google-analytics|googletagmanager|doubleclick|segment\.(io|com)|hotjar|facebook\.net)/;

export const test = base.extend<Pages>({
  page: async ({ page }, use, testInfo) => {
    await page.route(BLOCKED_HOSTS, (route) => route.abort());

    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(`[pageerror] ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(`[console] ${msg.text()}`);
    });

    await use(page);

    // Not a failure condition on its own, but useful evidence in the report.
    if (consoleErrors.length > 0) {
      await testInfo.attach("browser-console-errors", {
        body: consoleErrors.join("\n"),
        contentType: "text/plain",
      });
    }
  },
  homePage: async ({ page }, use) => use(new HomePage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  searchPage: async ({ page }, use) => use(new SearchPage(page)),
  leaderboardPage: async ({ page }, use) => use(new LeaderboardPage(page)),
});

export { expect } from "@playwright/test";
