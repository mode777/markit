import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  connectionStorageKey,
  readingStateStorageKey,
  writeConnection,
} from "../../lib/storage/connection";
import {
  jsonResponse,
  makeConnectionString,
  testConnection,
  tokenInfoResponse,
} from "../../test/connectionFixture";
import { ConnectionProvider } from "./ConnectionProvider";
import { useConnection } from "./useConnection";

function wrapper({ children }: { children: ReactNode }) {
  return (
    <ConnectionProvider initialConnection={null}>{children}</ConnectionProvider>
  );
}

function mockTokenInfo(response = tokenInfoResponse()) {
  const fetchMock = vi.fn(async () => jsonResponse(response));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("ConnectionProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses locally and persists only the parts", async () => {
    mockTokenInfo();
    const { result } = renderHook(() => useConnection(), { wrapper });

    await act(async () => {
      await result.current.connect(makeConnectionString());
    });

    expect(result.current.connection).toMatchObject({
      vdirId: "vdir-test",
      vdirName: "Notes",
      role: "editor",
      baseUrl: "https://files.example.com",
    });
    expect(result.current.error).toBeNull();

    const stored = window.localStorage.getItem(connectionStorageKey);
    expect(stored).not.toBeNull();
    expect(stored).not.toContain("sfconn_v1_");
    expect(JSON.parse(stored ?? "{}")).toMatchObject({
      vdirId: "vdir-test",
      token: "sf_v1_test_token",
    });
  });

  it("rejects a malformed string without a network request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useConnection(), { wrapper });

    await act(async () => {
      await expect(result.current.connect("not-a-connection")).rejects.toThrow();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.error?.code).toBe("malformed");
    expect(result.current.connection).toBeNull();
    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
  });

  it("does not save an unauthorized token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ message: "no" }, 401)),
    );
    const { result } = renderHook(() => useConnection(), { wrapper });

    await act(async () => {
      await expect(
        result.current.connect(makeConnectionString()),
      ).rejects.toThrow();
    });

    expect(result.current.error?.code).toBe("unauthorized");
    expect(result.current.connection).toBeNull();
    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
  });

  it("rejects a token whose vdir does not match", async () => {
    mockTokenInfo(
      tokenInfoResponse({ vdir: { id: "another-vdir", name: "Other" } }),
    );
    const { result } = renderHook(() => useConnection(), { wrapper });

    await act(async () => {
      await expect(
        result.current.connect(makeConnectionString()),
      ).rejects.toThrow();
    });

    expect(result.current.error?.code).toBe("forbidden");
    expect(result.current.connection).toBeNull();
  });

  it("bypasses the HTTP cache for file reads", async () => {
    writeConnection(testConnection);
    const fetchMock = vi.fn(async () => new Response("fresh"));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useConnection(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ConnectionProvider>{children}</ConnectionProvider>
      ),
    });

    await act(async () => {
      const response = await result.current.client?.read("note.md");
      await response?.text();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/files/"),
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("restores a stored connection", () => {
    writeConnection(testConnection);

    const { result } = renderHook(() => useConnection(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ConnectionProvider>{children}</ConnectionProvider>
      ),
    });

    expect(result.current.connection).toEqual(testConnection);
    expect(result.current.client).not.toBeNull();
  });

  it("disconnects and clears reading state", () => {
    writeConnection(testConnection);
    window.localStorage.setItem(readingStateStorageKey, "{}");

    const { result } = renderHook(() => useConnection(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ConnectionProvider>{children}</ConnectionProvider>
      ),
    });

    act(() => {
      result.current.disconnect();
    });

    expect(result.current.connection).toBeNull();
    expect(result.current.client).toBeNull();
    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
    expect(window.localStorage.getItem(readingStateStorageKey)).toBeNull();
  });
});
