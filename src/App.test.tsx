import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "./App";

describe("App", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("opens the connect screen when no connection is stored", async () => {
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
  });
});
