import { afterEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Markdown } from "../../lib/markdown/Markdown";
import { parseMarkdown } from "../../lib/markdown/parse";
import { applyHighlightRanges, HighlightPlanError } from "./plan";
import {
  mapSelection,
  selectionReasonMessage,
  type SelectionMapping,
} from "./selection";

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

function selectAll(article: HTMLElement): Selection {
  const range = document.createRange();
  range.selectNodeContents(article);
  const selection = window.getSelection();
  if (!selection) throw new Error("selection unavailable");
  selection.removeAllRanges();
  selection.addRange(range);
  return selection;
}

function expectOk(mapping: SelectionMapping) {
  if (!mapping.ok) throw new Error(`expected ok, got ${mapping.reason}`);
  return mapping;
}

function slices(source: string, mapping: SelectionMapping): string[] {
  const ok = expectOk(mapping);
  return ok.ranges.map((range) => source.slice(range.start, range.end));
}

function apply(source: string, mapping: SelectionMapping): string {
  return applyHighlightRanges(source, expectOk(mapping).ranges);
}

describe("mapSelection", () => {
  afterEach(() => {
    window.getSelection()?.removeAllRanges();
    document
      .querySelectorAll("[data-test-outside]")
      .forEach((node) => node.remove());
  });

  it("maps a plain phrase to its source slice", () => {
    const source = "A quiet sentence.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "quiet", "quiet"),
    );

    expect(slices(source, mapping)).toEqual(["quiet"]);
    expect(expectOk(mapping).text).toBe("quiet");
    expect(expectOk(mapping).plan.kind).toBe("write");
  });

  it("maps a phrase inside emphasis", () => {
    const source = "A **bold** phrase.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "bold", "bold"),
    );

    expect(slices(source, mapping)).toEqual(["bold"]);
  });

  it("maps a phrase spanning inline formatting", () => {
    const source = "One **bold** phrase and a [link](https://example.com).";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "One", "phrase"),
    );

    expect(slices(source, mapping)).toEqual(["One **bold** phrase"]);
    expect(expectOk(mapping).text).toBe("One bold phrase");
  });

  it("maps text with no spaces around inline formatting", () => {
    const source = "a**b**c";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual(["a**b**c"]);
    expect(apply(source, mapping)).toBe("==a**b**c==");
  });

  it("trims selected whitespace from the source range", () => {
    const source = "word next";
    const article = renderArticle(source);
    const selection = selectBetween(article, "word", "word", 0, 5);
    const mapping = mapSelection(article, source, selection);

    expect(slices(source, mapping)).toEqual(["word"]);
  });

  it("maps escaped characters through their backslashes", () => {
    const source = "a \\*b\\* c";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual(["a \\*b\\* c"]);
    expect(apply(source, mapping)).toBe("==a \\*b\\* c==");
  });

  it("maps character references to their whole source form", () => {
    const source = "a &amp; b";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual(["a &amp; b"]);
    expect(apply(source, mapping)).toBe("==a &amp; b==");
  });

  it("maps a single character reference to its whole source form", () => {
    const source = "a &amp; b";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "&", "&"),
    );

    expect(slices(source, mapping)).toEqual(["&amp;"]);
    expect(apply(source, mapping)).toBe("a ==&amp;== b");
  });

  it("maps an emoji written as a numeric reference", () => {
    const source = "a &#x1F600; b";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "😀", "😀", 0, 2),
    );

    expect(slices(source, mapping)).toEqual(["&#x1F600;"]);
    expect(apply(source, mapping)).toBe("a ==&#x1F600;== b");
  });

  it("preserves CRLF line endings", () => {
    const source = "first\r\nsecond";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "second", "second"),
    );

    expect(slices(source, mapping)).toEqual(["second"]);
    expect(apply(source, mapping)).toBe("first\r\n==second==");
  });

  it("splits a selection across paragraphs", () => {
    const source = "First paragraph.\n\nSecond paragraph.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "First", "Second"),
    );

    expect(slices(source, mapping)).toEqual(["First paragraph.", "Second"]);
    expect(apply(source, mapping)).toBe(
      "==First paragraph.==\n\n==Second== paragraph.",
    );
  });

  it("splits a selection across several paragraphs, including whole ones", () => {
    const source = "One.\n\nTwo.\n\nThree.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "One", "Three"),
    );

    expect(slices(source, mapping)).toEqual(["One.", "Two.", "Three"]);
    expect(apply(source, mapping)).toBe("==One.==\n\n==Two.==\n\n==Three==.");
  });

  it("splits a selection across a heading and a paragraph", () => {
    const source = "# Title\n\nBody text.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "Title", "Body"),
    );

    expect(slices(source, mapping)).toEqual(["Title", "Body"]);
    expect(apply(source, mapping)).toBe("# ==Title==\n\n==Body== text.");
  });

  it("keeps an already highlighted block unchanged while writing the rest", () => {
    const source = "One.\n\n==Two.==\n\nThree.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "One", "Three"),
    );

    expect(slices(source, mapping)).toEqual(["One.", "Two.", "Three"]);
    expect(expectOk(mapping).plan).toMatchObject({
      kind: "write",
      groups: [
        { start: 0, end: 4 },
        { start: 16, end: 21 },
      ],
    });
    expect(apply(source, mapping)).toBe(
      "==One.==\n\n==Two.==\n\n==Three==.",
    );
  });

  it("splits a selection across list items", () => {
    const source = "- first item\n- second item";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "first", "second"),
    );

    expect(slices(source, mapping)).toEqual(["first item", "second"]);
    expect(apply(source, mapping)).toBe("- ==first item==\n- ==second== item");
  });

  it("maps text beside a task checkbox", () => {
    const source = "- [ ] buy milk";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual(["buy milk"]);
    expect(apply(source, mapping)).toBe("- [ ] ==buy milk==");
  });

  it("splits a selection across table cells and rows", () => {
    const source =
      "| a | ==b== |\n| --- | --- |\n| ==c== | d |";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "a", "d"),
    );

    expect(slices(source, mapping)).toEqual(["a", "b", "c", "d"]);
    expect(apply(source, mapping)).toBe(
      "| ==a== | ==b== |\n| --- | --- |\n| ==c== | ==d== |",
    );
  });

  it("merges a selection that overlaps an existing highlight", () => {
    const source = "A ==marked== word.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "marked", "word."),
    );

    expect(slices(source, mapping)).toEqual(["marked== word."]);
    expect(expectOk(mapping).plan.kind).toBe("write");
    expect(apply(source, mapping)).toBe("A ==marked word.==");
  });

  it("merges a selection that overlaps a formatted highlight", () => {
    const source = "A ==critical **method** here== end.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "critical", "end"),
    );

    expect(apply(source, mapping)).toBe(
      "A ==critical **method** here end==.",
    );
  });

  it("keeps a selection that is already highlighted unchanged", () => {
    const source = "A ==marked== word.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "marked", "marked"),
    );

    expect(expectOk(mapping).plan.kind).toBe("unchanged");
    expect(apply(source, mapping)).toBe(source);
    expect(selectionReasonMessage("overlap")).toMatch(/already highlighted/i);
  });

  it("merges a selection that spans two highlights", () => {
    const source = "A ==one== and ==two== end.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "one", "two"),
    );

    expect(slices(source, mapping)).toEqual(["one== and ==two"]);
    expect(apply(source, mapping)).toBe("A ==one and two== end.");
  });

  it("merges text touching an existing highlight", () => {
    const source = "a==b==";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "a", "a", 0, 1),
    );

    expect(apply(source, mapping)).toBe("==ab==");
  });

  it("maps a selection spanning a hard line break", () => {
    const source = "a  \nb";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual(["a  \nb"]);
    expect(apply(source, mapping)).toBe("==a  \nb==");
  });

  it("maps a selection spanning a soft line break", () => {
    const source = "a\nb";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual(["a\nb"]);
    expect(apply(source, mapping)).toBe("==a\nb==");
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

  it("refuses selections that include inline code", () => {
    const source = "a `code` b";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(mapping).toMatchObject({ ok: false, reason: "code" });
  });

  it("refuses an image in the selection", () => {
    const source = "A ![alt](x.png) here.";
    const article = renderArticle(source);
    const mapping = mapSelection(
      article,
      source,
      selectBetween(article, "A", "here"),
    );

    expect(mapping).toMatchObject({ ok: false, reason: "unsupported" });
  });

  it("refuses an unsupported footnote reference", () => {
    const source = "A note[^1].\n\n[^1]: Text.";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(mapping).toMatchObject({ ok: false, reason: "unsupported" });
  });

  it("maps a partial Markdown construct but refuses to write it", () => {
    const source = "**bold** tail";
    const article = renderArticle(source);
    const selection = selectBetween(article, "bold", "tail", 0, 4);
    const mapping = mapSelection(article, source, selection);

    expect(slices(source, mapping)).toEqual(["bold** tail"]);
    expect(expectOk(mapping).plan.kind).toBe("write");
    expect(() => apply(source, mapping)).toThrow(HighlightPlanError);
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

  it("maps a whole-article selection", () => {
    const source = "# One\n\nTwo **three**.\n\n- four\n- five";
    const article = renderArticle(source);
    const mapping = mapSelection(article, source, selectAll(article));

    expect(slices(source, mapping)).toEqual([
      "One",
      "Two **three**.",
      "four",
      "five",
    ]);
    expect(apply(source, mapping)).toBe(
      "# ==One==\n\n==Two **three**.==\n\n- ==four==\n- ==five==",
    );
  });
});
