import { afterEach, describe, expect, it, vi } from "vitest";
import { StratofoldError, type StratofoldClient } from "@stratofold/client";
import { applyHighlightRanges } from "./plan";
import {
  createHighlights,
  deleteHighlight,
  HighlightWriteError,
  removeMarkers,
} from "./write";

function fakeClient(source = "Hello world") {
  const stat = vi.fn(async () => ({
    path: "note.md",
    name: "note.md",
    kind: "file" as const,
    size: source.length,
    mtime: new Date().toISOString(),
    version: "v1",
  }));
  const read = vi.fn(async () => new Response(source));
  const upload = vi.fn(async () => ({ path: "note.md", size: source.length + 4 }));

  return {
    client: { stat, read, upload } as unknown as StratofoldClient,
    stat,
    read,
    upload,
  };
}

describe("highlight writes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("inserts only the marker pair", () => {
    expect(applyHighlightRanges("Hello world", [{ start: 6, end: 11 }])).toBe(
      "Hello ==world==",
    );
  });

  it("preserves CRLF and a missing trailing newline", () => {
    const source = "first\r\nsecond";
    const range = { start: source.indexOf("second"), end: source.length };
    expect(applyHighlightRanges(source, [range])).toBe("first\r\n==second==");
  });

  it("uses UTF-16 offsets for emoji and accents", () => {
    const source = "Hi 😀 café";
    const emojiStart = source.indexOf("😀");
    expect(
      applyHighlightRanges(source, [
        { start: emojiStart, end: emojiStart + 2 },
      ]),
    ).toBe("Hi ==😀== café");
    const accentStart = source.indexOf("café");
    expect(
      applyHighlightRanges(source, [
        { start: accentStart, end: accentStart + 4 },
      ]),
    ).toBe("Hi 😀 ==café==");
  });

  it("does not touch bytes outside the range", () => {
    const source = "a \\==literal== b";
    const b = source.lastIndexOf("b");
    expect(applyHighlightRanges(source, [{ start: b, end: b + 1 }])).toBe(
      "a \\==literal== ==b==",
    );
  });

  it("removes only the marker pair", () => {
    expect(removeMarkers("Hello ==world==", 6, 15)).toBe("Hello world");
  });

  it("creates a highlight with a conditional upload", async () => {
    const { client, upload } = fakeClient();
    const result = await createHighlights(
      client,
      "note.md",
      [{ start: 6, end: 11 }],
      "Hello world",
    );

    expect(result).toBe("Hello ==world==");
    expect(upload).toHaveBeenCalledTimes(1);
    const [path, body, options] = upload.mock.calls[0] as unknown as [
      string,
      Blob,
      { ifVersion: string },
    ];
    expect(path).toBe("note.md");
    expect(options.ifVersion).toBe("v1");
    expect(body).toBeInstanceOf(Blob);
  });

  it("writes several block ranges in one upload", async () => {
    const source = "One.\n\nTwo.";
    const { client, upload } = fakeClient(source);
    const result = await createHighlights(
      client,
      "note.md",
      [
        { start: 0, end: 4 },
        { start: 6, end: 10 },
      ],
      source,
    );

    expect(result).toBe("==One.==\n\n==Two.==");
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("merges an overlapping range in one upload", async () => {
    const source = "A ==marked== word";
    const { client, upload } = fakeClient(source);
    const result = await createHighlights(
      client,
      "note.md",
      [{ start: 7, end: 17 }],
      source,
    );

    expect(result).toBe("A ==marked word==");
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("skips the upload when the selection is already highlighted", async () => {
    const source = "A ==marked== word";
    const { client, upload } = fakeClient(source);
    const result = await createHighlights(
      client,
      "note.md",
      [{ start: 4, end: 7 }],
      source,
    );

    expect(result).toBe(source);
    expect(upload).not.toHaveBeenCalled();
  });

  it("refuses a range that would not parse without uploading", async () => {
    const source = "a\\*b";
    const { client, upload } = fakeClient(source);

    await expect(
      createHighlights(client, "note.md", [{ start: 1, end: 3 }], source),
    ).rejects.toMatchObject({ kind: "verify" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("maps an unexpected upload failure to a server error", async () => {
    const { client, upload } = fakeClient();
    upload.mockRejectedValueOnce(new Error("boom"));

    await expect(
      createHighlights(client, "note.md", [{ start: 6, end: 11 }], "Hello world"),
    ).rejects.toMatchObject({ kind: "server" });
  });

  it("refuses a stale source without uploading", async () => {
    const { client, upload } = fakeClient("Changed world");

    await expect(
      createHighlights(client, "note.md", [{ start: 6, end: 11 }], "Hello world"),
    ).rejects.toMatchObject({ kind: "stale" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("maps a conditional upload conflict", async () => {
    const { client, upload } = fakeClient();
    upload.mockRejectedValueOnce(new StratofoldError("conflict", 412, "changed"));

    await expect(
      createHighlights(client, "note.md", [{ start: 6, end: 11 }], "Hello world"),
    ).rejects.toMatchObject({ kind: "conflict" });
  });

  it("maps unauthorized failures", async () => {
    const { client, stat } = fakeClient();
    stat.mockRejectedValueOnce(new StratofoldError("unauthorized", 401, "expired"));

    await expect(
      createHighlights(client, "note.md", [{ start: 6, end: 11 }], "Hello world"),
    ).rejects.toMatchObject({ kind: "unauthorized" });
  });

  it("refuses writes while offline", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    const { client, stat } = fakeClient();

    await expect(
      createHighlights(client, "note.md", [{ start: 6, end: 11 }], "Hello world"),
    ).rejects.toBeInstanceOf(HighlightWriteError);
    expect(stat).not.toHaveBeenCalled();
  });

  it("serializes writes for the same path", async () => {
    const events: string[] = [];
    let first = true;
    let uploads = 0;
    const client = {
      stat: vi.fn(async () => ({
        path: "note.md",
        name: "note.md",
        kind: "file" as const,
        size: 11,
        mtime: new Date().toISOString(),
        version: "v1",
      })),
      read: vi.fn(async () => {
        events.push(first ? "read-1" : "read-2");
        if (first) {
          first = false;
          await new Promise((resolve) => setTimeout(resolve, 15));
        }
        return new Response("Hello world");
      }),
      upload: vi.fn(async () => {
        uploads += 1;
        events.push(`upload-${uploads}`);
        return { path: "note.md", size: 15 };
      }),
    } as unknown as StratofoldClient;

    await Promise.all([
      createHighlights(client, "note.md", [{ start: 0, end: 5 }], "Hello world"),
      createHighlights(client, "note.md", [{ start: 6, end: 11 }], "Hello world"),
    ]);

    expect(events).toEqual(["read-1", "upload-1", "read-2", "upload-2"]);
  });

  it("deletes a highlight with the same protocol", async () => {
    const { client, upload } = fakeClient("Hello ==world==");
    const result = await deleteHighlight(
      client,
      "note.md",
      6,
      15,
      "Hello ==world==",
    );

    expect(result).toBe("Hello world");
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
