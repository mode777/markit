import { describe, expect, it } from "vitest";
import { ConfigurationError, StratofoldError } from "@stratofold/client";
import { ConnectError, toConnectError } from "./errors";

describe("connection error mapping", () => {
  it("maps a configuration error to malformed", () => {
    expect(toConnectError(new ConfigurationError("bad")).code).toBe("malformed");
  });

  it.each([
    ["unauthorized", "unauthorized"],
    ["forbidden", "forbidden"],
    ["notfound", "notfound"],
    ["retryable", "network"],
    ["server", "server"],
    ["rejected", "unknown"],
    ["conflict", "unknown"],
  ] as const)("maps %s to %s", (kind, code) => {
    expect(toConnectError(new StratofoldError(kind, 0, "failure")).code).toBe(
      code,
    );
  });

  it("preserves an existing ConnectError", () => {
    const original = new ConnectError("forbidden", "different vdir");
    expect(toConnectError(original)).toBe(original);
  });

  it("maps an unknown failure to unknown", () => {
    expect(toConnectError(new Error("boom")).code).toBe("unknown");
  });
});
