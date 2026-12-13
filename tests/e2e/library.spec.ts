import { expect, test } from "@playwright/test";
import { mockListing, seedConnection } from "./fixtures";

test("browses folders and markdown only", async ({ page }) => {
  await seedConnection(page);
  await mockListing(page);

  await page.goto("/markit/browse");

  await expect(page.getByRole("heading", { name: "Vault" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Essays" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Journal" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Reading list/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Scratch/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /cover/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /notes/ })).toHaveCount(0);

  await page.getByRole("link", { name: "Essays" }).click();

  await expect(page).toHaveURL(/\/markit\/browse\?path=Essays/);
  await expect(page.getByRole("heading", { name: "Essays" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /The Slow Web/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /On Attention/ })).toBeVisible();

  const widths = await page.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.inner);
});
