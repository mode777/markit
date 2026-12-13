import type { MarkdownNode } from "./types";

/**
 * Concatenates the text a reader actually sees for a rendered Markdown tree.
 * Inline boundaries contribute nothing, so `a**b**c` reads `abc`, matching the
 * DOM text nodes the renderer produces.
 */
export function renderedText(node: MarkdownNode): string {
  switch (node.type) {
    case "text":
    case "inlineCode":
    case "code":
      return node.value ?? "";

    case "image":
    case "imageReference":
      return node.alt ?? "";

    case "break":
    case "thematicBreak":
      return "";

    case "html":
    case "definition":
    case "footnoteDefinition":
      return "";

    case "footnoteReference":
      return `[${node.label ?? node.value ?? "?"}]`;

    default:
      if (node.children) {
        return node.children.map(renderedText).join("");
      }
      return node.value ?? "";
  }
}
