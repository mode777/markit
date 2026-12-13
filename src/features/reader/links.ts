import {
  isMarkdownFile,
  normalizeVirtualPath,
} from "../library/paths";

export type DocumentLink =
  | { kind: "read"; path: string }
  | { kind: "browse"; path: string };

/**
 * Resolves a relative or root-relative Markdown link against the current
 * document path. Fragment-only links stay in the current document and query
 * strings are ignored for routing.
 */
export function resolveDocumentLink(
  currentPath: string,
  href: string,
): DocumentLink | null {
  const raw = href.trim();
  if (raw === "" || raw.startsWith("#")) return null;

  const pathPart = raw.split("#")[0]?.split("?")[0] ?? "";
  if (pathPart === "") return null;

  const segments = pathPart.startsWith("/")
    ? []
    : normalizeVirtualPath(currentPath).split("/").slice(0, -1);

  for (const part of pathPart.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      segments.pop();
      continue;
    }
    segments.push(part);
  }

  const resolved = normalizeVirtualPath(segments.join("/"));
  return isMarkdownFile(resolved)
    ? { kind: "read", path: resolved }
    : { kind: "browse", path: resolved };
}
