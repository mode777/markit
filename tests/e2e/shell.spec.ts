import { expect, test } from "@playwright/test";

test("boots the connect screen at the phone viewport", async ({ page }) => {
  await page.goto("/markit/");

  await expect(
    page.getByRole("heading", { name: /connect your notes/i }),
  ).toBeVisible();

  const widths = await page.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));

  expect(widths.scroll).toBeLessThanOrEqual(widths.inner);
});

test("boots a deep link through the 404 document", async ({ page }) => {
  const response = await page.goto("/markit/read?path=Notes%2Ftest.md");

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: /connect your notes/i }),
  ).toBeVisible();
});

test("declares the manifest and registers the service worker", async ({
  page,
}) => {
  await page.goto("/markit/");

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/markit/manifest.webmanifest",
  );

  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const registrations = await navigator.serviceWorker.getRegistrations();
        return registrations.map((registration) => registration.scope);
      }),
    )
    .toEqual(expect.arrayContaining([expect.stringMatching(/\/markit\/$/)]));
});
