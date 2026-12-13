import { expect, test } from "@playwright/test";
import {
  documents,
  failTheNextUpload,
  mockListing,
  mockRead,
  mockWrite,
  resetFixtures,
  seedConnection,
} from "./fixtures";

const notePath = "Essays/On Attention.md";

async function openNote(page: import("@playwright/test").Page) {
  await page.goto("/markit/read?path=Essays%2FOn%20Attention.md");
  await expect(
    page.getByRole("heading", { name: "On Attention" }),
  ).toBeVisible();
}

async function selectUntilBar(
  page: import("@playwright/test").Page,
  phrase: string,
  buttonName: "Highlight" | "Copy",
) {
  await expect
    .poll(async () => {
      await selectPhrase(page, phrase);
      return page
        .getByRole("button", { name: buttonName })
        .isVisible()
        .catch(() => false);
    }, { timeout: 10_000 })
    .toBe(true);
}

async function selectPhrase(
  page: import("@playwright/test").Page,
  phrase: string,
) {
  await page.evaluate((needle) => {
    const article = document.querySelector(".reader__article");
    if (!article) throw new Error("article missing");
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
    let found: Text | null = null;
    let node = walker.nextNode();
    while (node) {
      if (node.textContent?.includes(needle)) {
        found = node as Text;
        break;
      }
      node = walker.nextNode();
    }
    if (!found) throw new Error("text missing");

    const start = found.data.indexOf(needle);
    const range = document.createRange();
    range.setStart(found, start);
    range.setEnd(found, start + needle.length);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  }, phrase);
}

async function selectAcross(
  page: import("@playwright/test").Page,
  startNeedle: string,
  endNeedle: string,
) {
  await page.evaluate(
    ([startNeedle, endNeedle]) => {
      const article = document.querySelector(".reader__article");
      if (!article) throw new Error("article missing");
      const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
      const texts: Text[] = [];
      let node = walker.nextNode();
      while (node) {
        texts.push(node as Text);
        node = walker.nextNode();
      }

      const startNode = texts.find((text) =>
        text.data.includes(startNeedle),
      );
      const endNode = texts.find((text) => text.data.includes(endNeedle));
      if (!startNode || !endNode) throw new Error("selection text missing");

      const range = document.createRange();
      range.setStart(
        startNode,
        startNode.data.indexOf(startNeedle),
      );
      range.setEnd(
        endNode,
        endNode.data.indexOf(endNeedle) + endNeedle.length,
      );
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
    },
    [startNeedle, endNeedle],
  );
}

test.beforeEach(() => {
  resetFixtures();
});

test("creates a highlight and persists it", async ({ page }) => {
  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await openNote(page);

  await selectUntilBar(page, "short note", "Highlight");
  await page.getByRole("button", { name: "Highlight" }).click();

  await expect(
    page.locator("mark").filter({ hasText: "short note" }),
  ).toBeVisible();
  await expect.poll(() => documents[notePath]).toContain("==short note==");

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "On Attention" }),
  ).toBeVisible();
  await expect(
    page.locator("mark").filter({ hasText: "short note" }),
  ).toBeVisible();
});

test("docks the selection actions at the bottom of the viewport", async ({
  page,
}) => {
  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await page.goto("/markit/read?path=Essays%2FThe%20Slow%20Web.md");
  await expect(
    page.getByRole("heading", { name: "The Slow Web" }),
  ).toBeVisible();

  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await selectUntilBar(page, "habit", "Highlight");

  const bar = page.getByRole("toolbar", { name: "Selection actions" });
  await expect(bar).toHaveClass(/selection-bar--dock/);

  const box = await bar.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 1);
  expect(box!.y + box!.height).toBeGreaterThan(viewport!.height - 120);
});

test.describe("narrow phone", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test("keeps the docked actions inside a 320 px viewport", async ({
    page,
  }) => {
    await seedConnection(page, "editor");
    await mockListing(page);
    await mockRead(page);
    await mockWrite(page);
    await openNote(page);

    await selectUntilBar(page, "short note", "Highlight");

    const bar = page.getByRole("toolbar", { name: "Selection actions" });
    const box = await bar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320 + 1);
    await expect(page.getByRole("button", { name: "Highlight" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  });
});

test("splits a multi-block selection and merges an existing mark", async ({
  page,
}) => {
  const slowWebPath = "Essays/The Slow Web.md";

  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await page.goto("/markit/read?path=Essays%2FThe%20Slow%20Web.md");
  await expect(
    page.getByRole("heading", { name: "The Slow Web" }),
  ).toBeVisible();

  await selectAcross(page, "We confuse", "borrowed");
  await expect(page.getByRole("button", { name: "Highlight" })).toBeVisible();
  await page.getByRole("button", { name: "Highlight" }).click();

  await expect
    .poll(() => documents[slowWebPath])
    .toContain(
      "==We confuse the speed of the feed with the speed of thought.==",
    );
  await expect
    .poll(() => documents[slowWebPath])
    .toContain(
      "==Attention is the only currency that cannot be borrowed==.",
    );
  expect(documents[slowWebPath]).not.toContain("==Attention==");
  await expect(page.locator("mark")).toHaveCount(2);
});

test("splits a selection that starts inside bold formatting", async ({
  page,
}) => {
  documents[notePath] =
    "# On Attention\n\nSome **bold words** to mark.\n";

  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await openNote(page);

  await selectAcross(page, "words", "mark");
  await expect(page.getByRole("button", { name: "Highlight" })).toBeVisible();
  await page.getByRole("button", { name: "Highlight" }).click();

  await expect
    .poll(() => documents[notePath])
    .toContain("Some **bold ==words==** ==to mark==.");
  await expect(page.locator("mark")).toHaveCount(2);
});

test("refuses a concurrent edit without writing", async ({ page }) => {
  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await openNote(page);

  await selectUntilBar(page, "short note", "Highlight");
  documents[notePath] = "# On Attention\n\nChanged elsewhere.\n";

  await page.getByRole("button", { name: "Highlight" }).click();

  await expect(page.getByText(/changed on the server/i)).toBeVisible();
  await expect(
    page.locator("mark").filter({ hasText: "short note" }),
  ).toHaveCount(0);
});

test("offers no highlight action to a viewer", async ({ page }) => {
  await seedConnection(page, "viewer");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await openNote(page);

  await selectUntilBar(page, "short note", "Copy");

  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Highlight" })).toHaveCount(0);
});

test("removes an existing highlight", async ({ page }) => {
  const highlighted = "# On Attention\n\nA ==short note== on looking at one thing at a time.\n";
  documents[notePath] = highlighted;

  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await openNote(page);

  await page.locator("mark").filter({ hasText: "short note" }).click();
  await page.getByRole("button", { name: "Remove highlight" }).click();

  await expect.poll(() => documents[notePath]).not.toContain("==short note==");
  await expect(
    page.locator("mark").filter({ hasText: "short note" }),
  ).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "On Attention" }),
  ).toBeVisible();
  await expect(
    page.locator("mark").filter({ hasText: "short note" }),
  ).toHaveCount(0);
});

test("keeps the highlight when removal conflicts", async ({ page }) => {
  const highlighted = "# On Attention\n\nA ==short note== on looking at one thing at a time.\n";
  documents[notePath] = highlighted;

  await seedConnection(page, "editor");
  await mockListing(page);
  await mockRead(page);
  await mockWrite(page);
  await openNote(page);

  await page.locator("mark").filter({ hasText: "short note" }).click();
  failTheNextUpload();
  await page.getByRole("button", { name: "Remove highlight" }).click();

  await expect(page.getByText(/changed on the server/i)).toBeVisible();
  await expect(
    page.locator("mark").filter({ hasText: "short note" }),
  ).toBeVisible();
  expect(documents[notePath]).toContain("==short note==");
});
