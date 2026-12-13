import { expect, test } from "@playwright/test";
import { mockListing, mockRead, seedConnection } from "./fixtures";

test("opens a cached note and listing after an offline reload", async ({
  page,
  context,
}) => {
  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);

  await page.goto("/markit/browse");
  await page.getByRole("link", { name: "Essays" }).click();
  await expect(page.getByRole("heading", { name: "Essays" })).toBeVisible();

  // Activate and take control with the production service worker.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Essays" })).toBeVisible();

  await page.getByRole("link", { name: /The Slow Web/ }).click();
  await expect(
    page.getByRole("heading", { name: "The Slow Web" }),
  ).toBeVisible();
  await page.waitForTimeout(300);
  await page.unroute("**/files/vdir-test/**");
  await page.unroute("**/api/sf/vdirs/vdir-test/ls");

  await context.setOffline(true);
  await page.reload();

  await expect(
    page.getByRole("heading", { name: "The Slow Web" }),
  ).toBeVisible();
  await expect(page.getByText("Offline copy")).toBeVisible();

  await page.getByRole("link", { name: /Back to Essays/ }).click();
  await expect(page.getByRole("heading", { name: "Essays" })).toBeVisible();
  await expect(page.getByText("Cached listing")).toBeVisible();
  await expect(page.getByRole("link", { name: /The Slow Web/ })).toBeVisible();
});
