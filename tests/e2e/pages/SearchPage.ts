import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class SearchPage extends BasePage {
  readonly results: Locator;
  readonly emptyState: Locator;

  constructor(page: Page) {
    super(page);
    // Results are <button>s (not links), each with the product logo as a named <img>.
    // Pagination buttons only have unnamed icons, so this filter leaves them out.
        // Results are <button>s (not links) with a stable data-test hook per product.
    this.results = page.locator('[data-test^="spotlight-result-product-"]');
    this.emptyState = page.getByText(/no results|nothing found|couldn.t find|no products/i).first();
  }

  resultNamed(name: string): Locator {
    return this.results.filter({ has: this.page.getByRole("img", { name, exact: true }) });
  }
}