export function normalizeVirtualPath(value: string): string {
  return value.split("/").filter((segment) => segment.length > 0).join("/");
}

export function parentVirtualPath(value: string): string {
  const parts = normalizeVirtualPath(value).split("/").filter(Boolean);
  parts.pop();
  return parts.join("/");
}

export function lastPathSegment(value: string): string {
  const parts = normalizeVirtualPath(value).split("/").filter(Boolean);
  return parts.at(-1) ?? "";
}

export function joinVirtualPath(base: string, name: string): string {
  return [normalizeVirtualPath(base), name].filter(Boolean).join("/");
}

export function isMarkdownFile(name: string): boolean {
  return /\.(md|markdown)$/i.test(name);
}

export function browseHref(value: string): string {
  const path = normalizeVirtualPath(value);
  return path === "" ? "/browse" : `/browse?path=${encodeURIComponent(path)}`;
}

export function readHref(value: string): string {
  return `/read?path=${encodeURIComponent(normalizeVirtualPath(value))}`;
}

export function displayTitle(name: string): string {
  return name.replace(/\.(md|markdown)$/i, "");
}

export type Breadcrumb = {
  label: string;
  path: string;
};

export function breadcrumbs(
  value: string,
  rootLabel: string,
): Breadcrumb[] {
  const parts = normalizeVirtualPath(value).split("/").filter(Boolean);
  const trail: Breadcrumb[] = [{ label: rootLabel, path: "" }];

  for (let index = 0; index < parts.length; index += 1) {
    trail.push({
      label: parts[index],
      path: parts.slice(0, index + 1).join("/"),
    });
  }

  return trail;
}
