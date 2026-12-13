import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { StratofoldError, type StratofoldClient } from "@stratofold/client";
import {
  ConnectionContext,
  type ConnectionContextValue,
} from "../connection/connectionContext";
import { testConnection } from "../../test/connectionFixture";
import { ReaderScreen } from "./ReaderScreen";

function response(source: string): Response {
  return { text: async () => source } as Response;
}

function renderReader(
  path: string,
  read: (target: string) => Promise<Response>,
) {
  const readMock = vi.fn(read);
  const client = { read: readMock } as unknown as StratofoldClient;
  const value: ConnectionContextValue = {
    connection: { ...testConnection, vdirName: "Vault" },
    client,
    error: null,
    connect: vi.fn(async () => testConnection),
    disconnect: vi.fn(),
    clearError: vi.fn(),
  };

  const result = render(
    <MemoryRouter
      initialEntries={[`/read?path=${encodeURIComponent(path)}`]}
    >
      <ConnectionContext.Provider value={value}>
        <ReaderScreen />
      </ConnectionContext.Provider>
    </MemoryRouter>,
  );

  return { ...result, read: readMock };
}

describe("ReaderScreen", () => {
  it("renders a GFM document with one H1 title", async () => {
    const { container } = renderReader("Journal/My Note.md", async () =>
      response(`# My Note

Some **strong** text.

- one
- two

> quote

| A | B |
| - | - |
| 1 | 2 |`),
    );

    expect(
      await screen.findByRole("heading", { name: "My Note" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { name: "My Note" }),
    ).toHaveLength(1);
    expect(container.querySelector("strong")?.textContent).toBe("strong");
    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelector("blockquote")?.textContent).toContain(
      "quote",
    );
  });

  it("uses the filename when the document has no H1", async () => {
    renderReader("Journal/Plain Note.md", async () =>
      response("Body without a title."),
    );

    expect(
      await screen.findByRole("heading", { name: "Plain Note" }),
    ).toBeInTheDocument();
  });

  it("shows an unauthorized error with a settings action", async () => {
    renderReader("Journal/Note.md", async () => {
      throw new StratofoldError("unauthorized", 401, "expired");
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /expired or was revoked/i,
    );
    expect(
      screen.getByRole("link", { name: /open settings/i }),
    ).toBeInTheDocument();
  });

  it("shows a not-found error with a library action", async () => {
    renderReader("Journal/Missing.md", async () => {
      throw new StratofoldError("notfound", 404, "missing");
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no longer there/i,
    );
    expect(
      screen.getByRole("link", { name: /back to library/i }),
    ).toHaveAttribute("href", "/browse?path=Journal");
  });

  it("navigates an internal Markdown link", async () => {
    const { read } = renderReader("Journal/Note.md", async (target) =>
      target.endsWith("Other.md")
        ? response("# Other\n\nDone.")
        : response("# Note\n\n[next](Other.md)"),
    );

    await screen.findByRole("heading", { name: "Note" });
    fireEvent.click(screen.getByRole("link", { name: "next" }));

    await waitFor(() =>
      expect(read).toHaveBeenCalledWith("Journal/Other.md"),
    );
    expect(
      await screen.findByRole("heading", { name: "Other" }),
    ).toBeInTheDocument();
  });

  it("toggles the reading chrome on a tap", async () => {
    const { container } = renderReader("Journal/Note.md", async () =>
      response("# Note\n\nText."),
    );

    await screen.findByRole("heading", { name: "Note" });
    const header = container.querySelector("header");
    const main = container.querySelector(".reader__main");

    expect(header).not.toHaveClass("is-hidden");
    if (!main) return;
    fireEvent.click(main);
    expect(header).toHaveClass("is-hidden");
    fireEvent.click(main);
    expect(header).not.toHaveClass("is-hidden");
  });

  it("offers a back link to the parent folder", async () => {
    renderReader("Journal/Note.md", async () => response("# Note"));

    expect(
      await screen.findByRole("link", { name: /back to journal/i }),
    ).toHaveAttribute("href", "/browse?path=Journal");
  });
});
