import { afterEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Markdown } from "../../lib/markdown/Markdown";
import { parseMarkdown } from "../../lib/markdown/parse";
import { mapSelection, selectionReasonMessage } from "./selection";

function renderArticle(source: string): HTMLElement {
  const { container } = render(
    <article>
      <Markdown document={parseMarkdown(source)} />
    </article>,
  );
  const article = container.querySelector("article");
  if (!article) throw new Error("article missing");
  return article;
}

function textNodes(article: HTMLElement): Text[] {
  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
}

function selectBetween(
  article: HTMLElement,
  startNeedle: string,
  endNeedle: string,
  startOffsetInNode = 0,
  endOffsetInNode = endNeedle.length,
): Selection {
  const nodes = textNodes(article);
  const startNode = nodes.find((node) => node.data.includes(startNeedle));
  const endNode = nodes.find((node) => node.data.includes(endNeedle));
  if (!startNode || !endNode) throw new Error("selection needles missing");

  const range = document.createRange();
  range.setStart(
    startNode,
    startNode.data.indexOf(startNeedle) + startOffsetInNode,
  );
  range.setEnd(endNode, endNode.data.indexOf(endNeedle) + endOffsetInNode);

  const selection = window.getSelection();
  if (!selection) throw new Error("selection unavailable");
  selection.removeAllRanges();
  selection.addRange(range);
  return selection;
}

describe("mapSelection", () => {
  afterEach(() => {
    window.getSelection()?.removeAllRanges();
    document.querySelectorAll("[data-test-outside]").forEach((node) => node.remove());
  });

  it("maps a plain phrase to its source slice", () => {
    const source = "A quiet sentence.";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectBetween(article, "quiet", "quiet"));

    expect(mapping.ok).toBe(true);
    if (mapping.ok) {
      expect(source.slice(mapping.range.start, mapping.range.end)).toBe("quiet");
      expect(mapping.text).toBe("quiet");
    }
  });

  it("maps a phrase inside emphasis", () => {
    const source = "A **bold** phrase.";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectBetween(article, "bold", "bold"));

    expect(mapping.ok).toBe(true);
    if (mapping.ok) {
      expect(source.slice(mapping.range.start, mapping.range.end)).toBe("bold");
    }
  });

  it("maps a phrase spanning inline formatting", () => {
    const source = "One **bold** phrase and a [link](https://example.com).";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectBetween(article, "One", "phrase"));

    expect(mapping.ok).toBe(true);
    if (mapping.ok) {
      expect(source.slice(mapping.range.start, mapping.range.end)).toBe(
        "One **bold** phrase",
      );
      expect(mapping.text).toBe("One bold phrase");
    }
  });

  it("trims selected whitespace from the source range", () => {
    const source = "word next";
    const article = renderArticle(source);
    const selection = selectBetween(article, "word", "word", 0, 5);
    const mapping = mapSelection(article, source, selection);

    expect(mapping.ok).toBe(true);
    if (mapping.ok) {
      expect(source.slice(mapping.range.start, mapping.range.end)).toBe("word");
    }
  });

  it("refuses a cross-block selection", () => {
    const source = "First paragraph.\n\nSecond paragraph.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "First", "Second"),
    );

    expect(mapping).toMatchObject({ ok: false, reason: "cross-block" });
  });

  it("refuses code selections", () => {
    const source = "`const x = 1;`";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "const", "const"),
    );

    expect(mapping).toMatchObject({ ok: false, reason: "code" });
  });

  it("refuses selections overlapping an existing highlight", () => {
    const source = "A ==marked== word.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "marked", "marked"),
    );

    expect(mapping).toMatchObject({ ok: false, reason: "overlap" });
  });

  it("refuses an image in the selection", () => {
    const source = "A ![alt](x.png) here.";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectBetween(article, "A", "here"));

    expect(mapping).toMatchObject({ ok: false, reason: "unsupported" });
  });

  it("refuses a partial Markdown construct", () => {
    const source = "**bold** tail";
    const article = renderArticle(source);
    const selection = selectBetween(article, "bold", "tail", 0, 4);
    const mapping = mapSelection(article, source, selection);

    expect(mapping).toMatchObject({ ok: false, reason: "mismatch" });
  });

  it("refuses a selection outside the article", () => {
    const article = renderArticle("Inside.");
    const outside = document.createElement("p");
    outside.dataset.testOutside = "true";
    outside.textContent = "Outside.";
    document.body.append(outside);

    const range = document.createRange();
    range.selectNodeContents(outside);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    expect(mapSelection(article, "Inside.", selection)).toMatchObject({
      ok: false,
      reason: "outside",
    });
  });

  it("refuses an empty selection", () => {
    const source = "Some text.";
    const article = renderArticle(source);
    const node = textNodes(article).find((item) => item.data.includes("Some"));
    if (!node) throw new Error("text missing");

    const range = document.createRange();
    range.setStart(node, 2);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    expect(mapSelection(article, source, selection)).toMatchObject({
      ok: false,
      reason: "empty",
    });
  });

  it("has a message for every reason", () => {
    expect(selectionReasonMessage("cross-block")).toMatch(/one paragraph/i);
    expect(selectionReasonMessage("overlap")).toMatch(/already highlighted/i);
  });
});
