import { describe, expect, it } from "vitest";
import { dockOffset } from "./useDockOffset";

describe("dockOffset", () => {
  it("is zero when the visual viewport fills the layout viewport", () => {
    expect(dockOffset(844, 844, 0)).toBe(0);
  });

  it("lifts by the browser chrome or keyboard inset", () => {
    expect(dockOffset(844, 760, 0)).toBe(84);
  });

  it("accounts for a shifted visual viewport", () => {
    expect(dockOffset(844, 700, 20)).toBe(124);
  });

  it("never returns a negative offset", () => {
    expect(dockOffset(700, 760, 0)).toBe(0);
  });
});
