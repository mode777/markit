import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { StratofoldError, type StratofoldClient } from "@stratofold/client";
import {
  cacheDocument,
  readCachedDocument,
  resetDocumentCacheForTests,
} from "../../lib/storage/documentCache";
import { testConnection } from "../../test/connectionFixture";
import {
  ConnectionContext,
  type ConnectionContextValue,
} from "../connection/connectionContext";
import { ReaderScreen } from "./ReaderScreen";

const path = "Journal/Note.md";

function renderReader(read: () => Promise<Response>) {
  const client = { read: vi.fn(read) } as unknown as StratofoldClient;
  const value: ConnectionContextValue = {
    connection: testConnection,
    client,
    error: null,
    connect: vi.fn(async () => testConnection),
    disconnect: vi.fn(),
    clearError: vi.fn(),
  };

  return render(
    <MemoryRouter initialEntries={[`/read?path=${encodeURIComponent(path)}`]}>
      <ConnectionContext.Provider value={value}>
        <ReaderScreen />
      </ConnectionContext.Provider>
    </MemoryRouter>,
  );
}

describe("Reader offline cache", () => {
  beforeEach(async () => {
    await resetDocumentCacheForTests();
  });

  it("falls back to a cached document with a label", async () => {
    await cacheDocument({
      vdirId: testConnection.vdirId,
      path,
      text: "# Cached\n\nOffline body.",
      version: "v1",
    });

    renderReader(async () => {
      throw new StratofoldError("retryable", 0, "network");
    });

    expect(
      await screen.findByRole("heading", { name: "Cached" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Offline copy")).toBeInTheDocument();
  });

  it("explains when no cached copy exists", async () => {
    renderReader(async () => {
      throw new StratofoldError("retryable", 0, "network");
    });

    expect(
      await screen.findByText(/Not downloaded yet/i),
    ).toBeInTheDocument();
  });

  it("caches a successful network read", async () => {
    renderReader(async () => {
      return new Response("# Fresh\n\nBody.", {
        headers: { ETag: '"v1"' },
      });
    });

    await screen.findByRole("heading", { name: "Fresh" });

    await waitFor(async () => {
      const cached = await readCachedDocument(testConnection.vdirId, path);
      expect(cached?.text).toBe("# Fresh\n\nBody.");
      expect(cached?.version).toBe("v1");
    });
  });
});
