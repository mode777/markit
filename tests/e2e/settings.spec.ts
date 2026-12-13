import { expect, test } from "@playwright/test";
import { mockListing, mockRead, seedConnection } from "./fixtures";

test("persists reading size and line height", async ({ page }) => {
  await seedConnection(page);
  await mockListing(page);
  await mockRead(page);

  await page.goto("/markit/settings");
  await expect(page.getByText("19 px")).toBeVisible();

  await page.getByRole("button", { name: /increase text size/i }).click();
  await page.getByRole("radio", { name: "Airy" }).check();

  await expect(page.getByText("20 px")).toBeVisible();
  expect(
    await page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--reading-size"),
    ),
  ).toBe("1.25rem");
  expect(
    await page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--reading-leading"),
    ),
  ).toBe("1.85");

  await page.reload();
  await expect(page.getByText("20 px")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Airy" })).toBeChecked();

  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole("button", { name: /increase text size/i }).click();
  await page.getByRole("button", { name: /increase text size/i }).click();
  await page.getByRole("button", { name: /increase text size/i }).click();
  await expect(page.getByText("23 px")).toBeVisible();

  const narrow = await page.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(narrow.scroll).toBeLessThanOrEqual(narrow.inner);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/markit/read?path=Essays%2FOn%20Attention.md");
  await expect(
    page.getByRole("heading", { name: "On Attention" }),
  ).toBeVisible();

  const readingStyles = await page.evaluate(() => {
    const element = document.querySelector(".markdown");
    if (!element) return null;
    const styles = getComputedStyle(element);
    return { fontSize: styles.fontSize, lineHeight: styles.lineHeight };
  });

  expect(readingStyles?.fontSize).toBe("23px");
  expect(Number.parseFloat(readingStyles?.lineHeight ?? "0")).toBeGreaterThan(
    40,
  );
});
