import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { StratofoldError, type StratofoldClient } from "@stratofold/client";
import {
  ConnectionContext,
  type ConnectionContextValue,
} from "../connection/connectionContext";
import { testConnection } from "../../test/connectionFixture";
import { ReaderScreen } from "./ReaderScreen";

const source = "# Note\n\nSome words to mark.";

function selectWords(container: HTMLElement) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node.textContent?.includes("words")) break;
    node = walker.nextNode();
  }
  if (!node) throw new Error("words text missing");
  const text = node as Text;
  const start = text.data.indexOf("words");
  const range = document.createRange();
  range.setStart(text, start);
  range.setEnd(text, start + "words".length);

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

function selectAcross(
  container: HTMLElement,
  startNeedle: string,
  endNeedle: string,
) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    texts.push(current as Text);
    current = walker.nextNode();
  }

  const startNode = texts.find((node) => node.data.includes(startNeedle));
  const endNode = texts.find((node) => node.data.includes(endNeedle));
  if (!startNode || !endNode) throw new Error("selection text missing");

  const range = document.createRange();
  range.setStart(startNode, startNode.data.indexOf(startNeedle));
  range.setEnd(
    endNode,
    endNode.data.indexOf(endNeedle) + endNeedle.length,
  );

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
}

function renderReader(
  role: "viewer" | "editor" = "editor",
  initialSource = source,
) {
  const read = vi.fn(async () => new Response(initialSource));
  const stat = vi.fn(async () => ({
    path: "Journal/Note.md",
    name: "Note.md",
    kind: "file" as const,
    size: source.length,
    mtime: new Date().toISOString(),
    version: "v1",
  }));
  const upload = vi.fn(async () => ({ path: "Journal/Note.md", size: source.length + 4 }));
  const client = { read, stat, upload } as unknown as StratofoldClient;
  const value: ConnectionContextValue = {
    connection: { ...testConnection, role, vdirName: "Vault" },
    client,
    error: null,
    connect: vi.fn(async () => testConnection),
    disconnect: vi.fn(),
    clearError: vi.fn(),
  };

  const result = render(
    <MemoryRouter
      initialEntries={["/read?path=Journal%2FNote.md"]}
    >
      <ConnectionContext.Provider value={value}>
        <ReaderScreen />
      </ConnectionContext.Provider>
    </MemoryRouter>,
  );

  return { ...result, read, stat, upload };
}

describe("Reader highlighting", () => {
  afterEach(() => {
    window.getSelection()?.removeAllRanges();
  });

  it("creates a highlight through the selection bar", async () => {
    const { container, upload } = renderReader("editor");
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectWords(container);
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      expect(container.querySelector("mark")).toHaveTextContent("words");
    });
  });

  it("docks the selection actions at the bottom of the viewport", async () => {
    const { container } = renderReader("editor");
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectWords(container);
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });

    const bar = screen.getByRole("toolbar", { name: "Selection actions" });
    expect(bar).toHaveClass("selection-bar--dock");
    expect(bar).not.toHaveAttribute("style");
  });

  it("offers only copy to a viewer", async () => {
    const { container } = renderReader("viewer");
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectWords(container);
      expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Highlight" })).toBeNull();
  });

  it("shows no removal action to a viewer", async () => {
    const highlighted = "# Note\n\nSome ==words== to mark.";
    const { container } = renderReader("viewer", highlighted);
    await screen.findByRole("heading", { name: "Note" });

    const mark = container.querySelector("mark");
    if (!mark) throw new Error("mark missing");
    fireEvent.click(mark);

    expect(
      screen.queryByRole("button", { name: "Remove highlight" }),
    ).toBeNull();
  });

  it("restores the source and explains a conflict", async () => {
    const { container, upload } = renderReader("editor");
    upload.mockRejectedValueOnce(new StratofoldError("conflict", 412, "changed"));
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectWords(container);
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

    expect(
      await screen.findByText(/changed on the server/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    expect(container.querySelector("mark")).toBeNull();
  });

  it("splits a multi-paragraph selection into per-block highlights", async () => {
    const source = "# Note\n\nSome words to mark.\n\nAnother line.";
    const { container, upload } = renderReader("editor", source);
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectAcross(container, "words", "Another");
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    const call = upload.mock.calls[0] as unknown as [string, Blob, unknown];
    expect(await readBlob(call[1])).toBe(
      "# Note\n\nSome ==words to mark.==\n\n==Another== line.",
    );
  });

  it("merges a selection that overlaps an existing highlight", async () => {
    const source = "# Note\n\nSome ==words== to mark.";
    const { container, upload } = renderReader("editor", source);
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectAcross(container, "words", "mark");
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    const call = upload.mock.calls[0] as unknown as [string, Blob, unknown];
    expect(await readBlob(call[1])).toBe("# Note\n\nSome ==words to mark==.");
  });

  it("highlights the reported bold-and-mark phrase", async () => {
    const source =
      "# Note\n\nTreat the spec as a **==change== contract for ambiguous or high-risk work**, not as the source of truth for the system.";
    const { container, upload } = renderReader("editor", source);
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectAcross(container, "Treat", "source");
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    const call = upload.mock.calls[0] as unknown as [string, Blob, unknown];
    expect(await readBlob(call[1])).toBe(
      "# Note\n\n==Treat the spec as a **change contract for ambiguous or high-risk work**, not as the source== of truth for the system.",
    );
  });

  it("splits a selection that starts inside bold formatting", async () => {
    const source = "# Note\n\nSome **bold words** to mark.";
    const { container, upload } = renderReader("editor", source);
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectAcross(container, "words", "mark");
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    const call = upload.mock.calls[0] as unknown as [string, Blob, unknown];
    expect(await readBlob(call[1])).toBe(
      "# Note\n\nSome **bold ==words==** ==to mark==.",
    );
  });

  it("disables Highlight when the selection is already highlighted", async () => {
    const source = "# Note\n\nSome ==words== to mark.";
    const { container, upload } = renderReader("editor", source);
    await screen.findByRole("heading", { name: "Note" });

    await waitFor(() => {
      selectWords(container);
      expect(
        screen.getByRole("button", { name: "Highlight" }),
      ).toBeDisabled();
    });

    expect(screen.getByText(/already highlighted/i)).toBeInTheDocument();
    expect(upload).not.toHaveBeenCalled();
  });
});
