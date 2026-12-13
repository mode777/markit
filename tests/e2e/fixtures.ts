import type { Page } from "@playwright/test";

export const testConnection = {
  baseUrl: "http://127.0.0.1:4173",
  vdirId: "vdir-test",
  token: "sf_v1_test_token",
  vdirName: "Vault",
  role: "editor",
  savedAt: "2026-12-13T00:00:00.000Z",
};

type FixtureEntry = {
  name: string;
  dir: boolean;
  size: number;
  modtime: string;
  version: string;
};

function file(name: string): FixtureEntry {
  return {
    name,
    dir: false,
    size: 128,
    modtime: new Date().toISOString(),
    version: `${name}-v1`,
  };
}

function folder(name: string): FixtureEntry {
  return {
    name,
    dir: true,
    size: 0,
    modtime: new Date().toISOString(),
    version: `${name}-v1`,
  };
}

const rootNotes = Array.from(
  { length: 20 },
  (_, index) => file(`Note ${String(index + 1).padStart(2, "0")}.md`),
);

export const listings: Record<string, FixtureEntry[]> = {
  "": [
    folder("Essays"),
    folder("Journal"),
    file("Reading list.md"),
    file("Scratch.markdown"),
    ...rootNotes,
    file("cover.png"),
    file("notes.txt"),
  ],
  Essays: [file("The Slow Web.md"), file("On Attention.md")],
  Journal: [file("Entry.md")],
};

const paragraphs = Array.from(
  { length: 24 },
  (_, index) =>
    `Paragraph ${index + 1}. Attention is not a resource to be spent; it is a place to live. The page can wait.`,
).join("\n\n");

export const versions: Record<string, string> = {};
let failNextUpload = false;

export const documents: Record<string, string> = {
  "Essays/The Slow Web.md": `# The Slow Web

We confuse the speed of the feed with the speed of thought.

==Attention== is the only currency that cannot be borrowed.

${paragraphs}

| Practice | Effect |
| --- | --- |
| Read slowly | Remember more |
| Close the feed | Notice the day |

> The page is not the problem; the habit is.

\`\`\`text
Read. Rest. Return.
\`\`\`
`,
  "Essays/On Attention.md": `# On Attention

A short note on looking at one thing at a time.
`,
  "Note 10.md": `# Note 10

A note from the middle of the library.
`,
  "Journal/Entry.md": `# Entry

A journal entry.
`,
};

const initialDocuments = { ...documents };

export function resetFixtures(): void {
  Object.assign(documents, initialDocuments);
  for (const key of Object.keys(versions)) delete versions[key];
  failNextUpload = false;
}

export function failTheNextUpload(): void {
  failNextUpload = true;
}

export async function seedConnection(
  page: Page,
  role: "viewer" | "editor" = "editor",
): Promise<void> {
  await page.addInitScript((connection) => {
    window.localStorage.setItem(
      "markit.connection.v1",
      JSON.stringify(connection),
    );
  }, { ...testConnection, role });
}

export async function mockListing(page: Page): Promise<void> {
  await page.route("**/api/sf/vdirs/vdir-test/ls", async (route) => {
    const body = route.request().postDataJSON() as { path?: string };
    const entries = listings[body.path ?? ""] ?? [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ entries }),
    });
  });
}

export async function mockRead(page: Page): Promise<void> {
  await page.route("**/files/vdir-test/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const prefix = "/files/vdir-test/";
    const path = decodeURIComponent(pathname.slice(prefix.length));
    const source = documents[path];

    if (!source) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ message: "Not found" }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "text/markdown; charset=utf-8",
      body: source,
    });
  });
}

export async function mockWrite(page: Page): Promise<void> {
  await page.route("**/api/sf/vdirs/vdir-test/stat", async (route) => {
    const body = route.request().postDataJSON() as { path?: string };
    const path = body.path ?? "";
    const source = documents[path];

    if (source === undefined) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ message: "Not found" }),
      });
      return;
    }

    const name = path.split("/").at(-1) ?? path;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        path,
        name,
        kind: "file",
        size: source.length,
        mtime: new Date().toISOString(),
        version: versions[path] ?? "v1",
      }),
    });
  });

  await page.route(/\/api\/sf\/vdirs\/vdir-test\/upload/, async (route) => {
    const url = new URL(route.request().url());
    const path = url.searchParams.get("path") ?? "";
    const current = versions[path] ?? "v1";
    const ifMatch = route.request().headers()["if-match"];

    if (failNextUpload) {
      failNextUpload = false;
      await route.fulfill({
        status: 412,
        contentType: "application/json",
        body: JSON.stringify({ message: "Conflict", version: current }),
      });
      return;
    }

    if (ifMatch !== `"${current}"`) {
      await route.fulfill({
        status: 412,
        contentType: "application/json",
        body: JSON.stringify({ message: "Conflict", version: current }),
      });
      return;
    }

    const body = route.request().postDataBuffer()?.toString("utf8") ?? "";
    documents[path] = body;
    versions[path] = `v${Number(current.slice(1)) + 1}`;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ path, size: body.length }),
    });
  });
}
