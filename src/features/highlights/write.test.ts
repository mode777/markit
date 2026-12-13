import { afterEach, describe, expect, it, vi } from "vitest";
import { StratofoldError, type StratofoldClient } from "@stratofold/client";
import {
  createHighlight,
  deleteHighlight,
  HighlightWriteError,
  insertMarkers,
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
    expect(insertMarkers("Hello world", { start: 6, end: 11 })).toBe(
      "Hello ==world==",
    );
  });

  it("preserves CRLF and a missing trailing newline", () => {
    const source = "first\r\nsecond";
    const range = { start: source.indexOf("second"), end: source.length };
    expect(insertMarkers(source, range)).toBe("first\r\n==second==");
  });

  it("uses UTF-16 offsets for emoji and accents", () => {
    const source = "Hi 😀 café";
    const emojiStart = source.indexOf("😀");
    expect(insertMarkers(source, { start: emojiStart, end: emojiStart + 2 })).toBe(
      "Hi ==😀== café",
    );
    const accentStart = source.indexOf("café");
    expect(
      insertMarkers(source, { start: accentStart, end: accentStart + 4 }),
    ).toBe("Hi 😀 ==café==");
  });

  it("does not touch bytes outside the range", () => {
    const source = "a \\==literal== b";
    const b = source.lastIndexOf("b");
    expect(insertMarkers(source, { start: b, end: b + 1 })).toBe(
      "a \\==literal== ==b==",
    );
  });

  it("removes only the marker pair", () => {
    expect(removeMarkers("Hello ==world==", 6, 15)).toBe("Hello world");
  });

  it("creates a highlight with a conditional upload", async () => {
    const { client, upload } = fakeClient();
    const result = await createHighlight(
      client,
      "note.md",
      { start: 6, end: 11 },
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

  it("refuses a stale source without uploading", async () => {
    const { client, upload } = fakeClient("Changed world");

    await expect(
      createHighlight(client, "note.md", { start: 6, end: 11 }, "Hello world"),
    ).rejects.toMatchObject({ kind: "stale" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("maps a conditional upload conflict", async () => {
    const { client, upload } = fakeClient();
    upload.mockRejectedValueOnce(new StratofoldError("conflict", 412, "changed"));

    await expect(
      createHighlight(client, "note.md", { start: 6, end: 11 }, "Hello world"),
    ).rejects.toMatchObject({ kind: "conflict" });
  });

  it("maps unauthorized failures", async () => {
    const { client, stat } = fakeClient();
    stat.mockRejectedValueOnce(new StratofoldError("unauthorized", 401, "expired"));

    await expect(
      createHighlight(client, "note.md", { start: 6, end: 11 }, "Hello world"),
    ).rejects.toMatchObject({ kind: "unauthorized" });
  });

  it("refuses writes while offline", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    const { client, stat } = fakeClient();

    await expect(
      createHighlight(client, "note.md", { start: 6, end: 11 }, "Hello world"),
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
      createHighlight(client, "note.md", { start: 0, end: 5 }, "Hello world"),
      createHighlight(client, "note.md", { start: 6, end: 11 }, "Hello world"),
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
