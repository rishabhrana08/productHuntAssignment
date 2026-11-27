import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class ProductPage extends BasePage {
  readonly heading: Locator;
  readonly upvoteButton: Locator;
  readonly authModal: Locator;
  readonly notFoundMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole("heading", { level: 1 }).first();
    this.upvoteButton = page.locator('[data-test="vote-button"]').first();
    // Note: the modal has no role="dialog", so getByRole can't find it (logged as an a11y finding).
    this.authModal = page.locator('[data-test="modal"]');
    this.notFoundMessage = page.getByText(/not found|404|doesn.t exist|couldn.t find/i).first();
  }

  openBySlug(slug: string) {
    return this.open(`/products/${slug}`);
  }
}