import { test, type Page, type Response } from "@playwright/test";

export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  protected async open(path: string): Promise<Response | null> {
    const response = await this.page.goto(path, { waitUntil: "domcontentloaded" });
    await this.skipIfBotChallenge();
    return response;
  }

  /**
   * Product Hunt sits behind bot protection that sometimes challenges headless browsers,
   * on first load or on later navigations. A challenge page is not a product bug, so we skip
   * with a clear annotation instead of failing. We deliberately don't try to evade it.
   * Call this after any navigation, not just goto().
   */
  async skipIfBotChallenge(): Promise<void> {
    const title = await this.page.title();
    const challenged =
      /just a moment|attention required/i.test(title) ||
      (await this.page.getByText(/verify you are human/i).count()) > 0;

    test.skip(challenged, "Blocked by bot protection challenge (see README > Known limitations)");
  }
}