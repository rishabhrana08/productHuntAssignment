import { expect, type Locator, type Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { productLinks } from "./locators";

export class HomePage extends BasePage {
  readonly productLinks: Locator;
  readonly searchTrigger: Locator;
  readonly searchInput: Locator;

  constructor(page: Page) {
    super(page);
    this.productLinks = productLinks(page);
    // The header input is read-only; clicking it opens an overlay with the real input.
    this.searchTrigger = page.locator('[data-test="header-search-input"]');
    // Whatever input has focus after clicking the trigger and isn't the read-only trigger itself.
    this.searchInput = page.locator("input:focus:not([readonly])");  }

  goto() {
    return this.open("/");
  }

  async search(term: string) {
    // The header is server-rendered, so an early click can land before React attaches handlers.
    // Retry click + "overlay input is focused" as one unit instead of adding a fixed wait.
    await expect(async () => {
      await this.searchTrigger.click();
      await expect(this.searchInput).toBeEditable({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });

    await this.searchInput.fill(term);
    await this.searchInput.press("Enter");
  }

  /** Clicks the first launch and waits until we're actually on its page. */
  async openFirstProduct(): Promise<string> {
    const link = this.productLinks.first();
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href")) ?? "";
    await link.click();
    await this.page.waitForURL(/\/(posts|products)\//);
    await this.skipIfBotChallenge();
    return href;
  }
}