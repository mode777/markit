import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./parse";

describe("parseMarkdown", () => {
  it("parses GFM with source positions", () => {
    const document = parseMarkdown("# Title\n\nText");
    const heading = document.root.children?.[0];
    const paragraph = document.root.children?.[1];
    const text = paragraph?.children?.[0];

    expect(heading?.type).toBe("heading");
    expect(paragraph?.type).toBe("paragraph");
    expect(text?.position?.start.offset).toBe(9);
    expect(text?.position?.end.offset).toBe(13);
  });

  it("keeps the original source string", () => {
    const source = "| A | B |\n| - | - |\n| 1 | 2 |";
    expect(parseMarkdown(source).source).toBe(source);
  });
});
