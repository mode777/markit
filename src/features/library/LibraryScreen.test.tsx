import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { LsEntry, StratofoldClient } from "@stratofold/client";
import { StratofoldError } from "@stratofold/client";
import {
  ConnectionContext,
  type ConnectionContextValue,
} from "../connection/connectionContext";
import { testConnection } from "../../test/connectionFixture";
import {
  cacheListing,
  readCachedListing,
  resetListingCacheForTests,
} from "../../lib/storage/listingCache";
import { LibraryScreen } from "./LibraryScreen";

const now = new Date().toISOString();

function entry(
  name: string,
  dir: boolean,
  modtime = now,
): LsEntry {
  return {
    name,
    dir,
    size: dir ? 0 : 10,
    modtime,
    version: `${name}-v1`,
  };
}

function renderLibrary(
  entries: LsEntry[] | (() => Promise<LsEntry[]>),
  initialPath = "",
) {
  const list = vi.fn(
    typeof entries === "function" ? entries : async () => entries,
  );
  const client = { list } as unknown as StratofoldClient;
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
      initialEntries={[initialPath === "" ? "/browse" : `/browse?path=${encodeURIComponent(initialPath)}`]}
    >
      <ConnectionContext.Provider value={value}>
        <LibraryScreen />
      </ConnectionContext.Provider>
    </MemoryRouter>,
  );

  return { ...result, list };
}

describe("LibraryScreen", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await resetListingCacheForTests();
  });

  it("shows folders first and hides non-Markdown files", async () => {
    renderLibrary([
      entry("zeta.md", false),
      entry("Alpha", true),
      entry("beta.markdown", false),
      entry("image.png", false),
      entry("alpha.md", false),
      entry("notes.txt", false),
    ]);

    await screen.findByText("Alpha");
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Alpha›",
      "alphaToday",
      "betaToday",
      "zetaToday",
    ]);
  });

  it("renders breadcrumbs and encoded child links", async () => {
    renderLibrary([entry("Notes #1", true), entry("Why?.md", false)], "Journal");

    await screen.findByText("Notes #1");
    expect(screen.getByRole("navigation", { name: /breadcrumb/i })).toHaveTextContent(
      "Vault/Journal",
    );

    expect(screen.getByRole("link", { name: "Notes #1" })).toHaveAttribute(
      "href",
      "/browse?path=Journal%2FNotes%20%231",
    );
    expect(screen.getByRole("link", { name: /Why\?/ })).toHaveAttribute(
      "href",
      "/read?path=Journal%2FWhy%3F.md",
    );
  });

  it("refreshes in place without clearing the list", async () => {
    let call = 0;
    const { list } = renderLibrary(async () => {
      call += 1;
      return call === 1
        ? [entry("alpha.md", false)]
        : [entry("beta.md", false)];
    });

    await screen.findByText("alpha");
    fireEvent.click(screen.getByRole("button", { name: /refresh folder/i }));

    await screen.findByText("beta");
    expect(screen.queryByText("alpha")).not.toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("supports pull-to-refresh", async () => {
    let call = 0;
    const { list, container } = renderLibrary(async () => {
      call += 1;
      return call === 1
        ? [entry("alpha.md", false)]
        : [entry("beta.md", false)];
    });

    await screen.findByText("alpha");
    const main = container.querySelector(".library__main");
    expect(main).not.toBeNull();
    if (!main) return;

    fireEvent.touchStart(main, { touches: [{ clientY: 0 }] });
    fireEvent.touchMove(main, { touches: [{ clientY: 80 }] });
    fireEvent.touchEnd(main);

    await screen.findByText("beta");
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("explains an empty folder", async () => {
    renderLibrary([]);

    expect(await screen.findByText("No Markdown here.")).toBeInTheDocument();
  });

  it("explains an unauthorized listing with a settings action", async () => {
    renderLibrary(async () => {
      throw new StratofoldError("unauthorized", 401, "expired");
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /access token has expired/i,
    );
    expect(
      screen.getByRole("link", { name: /open settings/i }),
    ).toBeInTheDocument();
  });

  it("explains a missing folder with a root action", async () => {
    renderLibrary(async () => {
      throw new StratofoldError("notfound", 404, "missing");
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no longer there/i,
    );
    expect(
      screen.getByRole("link", { name: /go to root/i }),
    ).toHaveAttribute("href", "/browse");
  });

  it("falls back to a cached listing offline", async () => {
    await cacheListing({
      vdirId: testConnection.vdirId,
      path: "",
      entries: [entry("cached.md", false)],
    });
    renderLibrary(async () => {
      throw new StratofoldError("retryable", 0, "offline");
    });

    expect(await screen.findByText("cached")).toBeInTheDocument();
    expect(screen.getByText("Cached listing")).toBeInTheDocument();
  });

  it("caches a successful listing", async () => {
    renderLibrary([entry("fresh.md", false)]);
    await screen.findByText("fresh");

    await waitFor(async () => {
      expect(await readCachedListing(testConnection.vdirId, "")).not.toBeNull();
    });
  });

  it("shows a loading state before entries arrive", async () => {
    let resolveList: (entries: LsEntry[]) => void = () => undefined;
    const pending = new Promise<LsEntry[]>((resolve) => {
      resolveList = resolve;
    });
    renderLibrary(() => pending);

    expect(screen.getByText("Opening folder…")).toBeInTheDocument();
    resolveList([]);
    await waitFor(() =>
      expect(screen.getByText("No Markdown here.")).toBeInTheDocument(),
    );
  });
});
