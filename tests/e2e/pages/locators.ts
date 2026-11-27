import type { Page } from "@playwright/test";

// Launch cards link to /posts/<slug> or /products/<slug>. Matching on href keeps us
// away from generated CSS class names, which change on every deploy.
export const productLinks = (page: Page) =>
  page.locator('main a[href^="/posts/"], main a[href^="/products/"]');
