import { expect, test } from "@playwright/test";
import { mockListing, mockRead, seedConnection } from "./fixtures";

test("reads a note, keeps the position, and returns to the folder", async ({
  page,
}) => {
  await seedConnection(page);
  await mockListing(page);
  await mockRead(page);

  await page.goto("/markit/browse");
  await page.getByRole("link", { name: "Essays" }).click();
  await page.getByRole("link", { name: /The Slow Web/ }).click();

  await expect(
    page.getByRole("heading", { name: "The Slow Web" }),
  ).toBeVisible();
  await expect(
    page.getByText(/We confuse the speed of the feed/),
  ).toBeVisible();
  await expect(
    page.locator("mark").filter({ hasText: "Attention" }),
  ).toBeVisible();

  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await page.waitForTimeout(250);
  const firstPosition = await page.evaluate(() => window.scrollY);
  expect(firstPosition).toBeGreaterThan(0);

  await page.getByRole("link", { name: /Back to Essays/ }).click();
  await expect(page.getByRole("heading", { name: "Essays" })).toBeVisible();

  await page.getByRole("link", { name: /The Slow Web/ }).click();
  await expect(
    page.getByRole("heading", { name: "The Slow Web" }),
  ).toBeVisible();
  await page.waitForTimeout(300);

  const restoredPosition = await page.evaluate(() => window.scrollY);
  expect(restoredPosition).toBeGreaterThan(0);

  const widths = await page.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.inner);

  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(150);
  const narrow = await page.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(narrow.scroll).toBeLessThanOrEqual(narrow.inner);
});

test("restores the library scroll after reading", async ({ page }) => {
  await seedConnection(page);
  await mockListing(page);
  await mockRead(page);

  await page.goto("/markit/browse");
  await expect(page.getByRole("link", { name: "Note 10" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);

  await page.getByRole("link", { name: "Note 10" }).click();
  await expect(page.getByRole("heading", { name: "Note 10" })).toBeVisible();

  await page.getByRole("link", { name: /Back to Vault/ }).click();
  await expect(page.getByRole("heading", { name: "Vault" })).toBeVisible();
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => window.scrollY);
  expect(after).toBeGreaterThan(0);
  expect(Math.abs(after - before)).toBeLessThan(80);
});
