import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { remarkHighlightMark } from "remark-highlight-mark";
import type { MarkdownDocument, MarkdownNode } from "./types";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkHighlightMark);

export function parseMarkdown(source: string): MarkdownDocument {
  return {
    source,
    root: processor.parse(source) as unknown as MarkdownNode,
  };
}
