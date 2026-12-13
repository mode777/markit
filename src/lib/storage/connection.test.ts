import { beforeEach, describe, expect, it } from "vitest";
import {
  clearConnection,
  clearReadingState,
  connectionStorageKey,
  libraryScrollStorageKey,
  readConnection,
  readingStateStorageKey,
  writeConnection,
} from "./connection";
import { testConnection } from "../../test/connectionFixture";

describe("connection storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("round-trips a valid connection", () => {
    writeConnection(testConnection);

    expect(readConnection()).toEqual(testConnection);
  });

  it("clears a corrupted entry and returns null", () => {
    window.localStorage.setItem(connectionStorageKey, "{not json");

    expect(readConnection()).toBeNull();
    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
  });

  it("rejects a non-http origin and clears it", () => {
    window.localStorage.setItem(
      connectionStorageKey,
      JSON.stringify({ ...testConnection, baseUrl: "javascript:alert(1)" }),
    );

    expect(readConnection()).toBeNull();
    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
  });

  it("rejects an unknown role and clears it", () => {
    window.localStorage.setItem(
      connectionStorageKey,
      JSON.stringify({ ...testConnection, role: "owner" }),
    );

    expect(readConnection()).toBeNull();
  });

  it("clears the connection and reading state", () => {
    writeConnection(testConnection);
    window.localStorage.setItem(readingStateStorageKey, "{}");
    window.sessionStorage.setItem(libraryScrollStorageKey, "{}");

    clearConnection();
    clearReadingState();

    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
    expect(window.localStorage.getItem(readingStateStorageKey)).toBeNull();
    expect(window.sessionStorage.getItem(libraryScrollStorageKey)).toBeNull();
  });
});
