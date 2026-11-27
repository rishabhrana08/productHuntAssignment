import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { productLinks } from "./locators";

export class LeaderboardPage extends BasePage {
  readonly productLinks: Locator;

  constructor(page: Page) {
    super(page);
    this.productLinks = productLinks(page);
  }

  openDaily(date: Date) {
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();
    return this.open(`/leaderboard/daily/${y}/${m}/${d}`);
  }
}
