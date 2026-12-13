import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "../../app/AppRoutes";
import {
  jsonResponse,
  makeConnectionString,
  tokenInfoResponse,
} from "../../test/connectionFixture";
import { ConnectionProvider } from "./ConnectionProvider";

function renderConnect() {
  return render(
    <MemoryRouter initialEntries={["/connect"]}>
      <ConnectionProvider initialConnection={null}>
        <AppRoutes />
      </ConnectionProvider>
    </MemoryRouter>,
  );
}

describe("ConnectScreen", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("discloses device storage before connecting", () => {
    renderConnect();

    expect(
      screen.getByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/stays on this device/i)).toBeInTheDocument();
  });

  it("connects and opens the library", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(tokenInfoResponse())),
    );
    renderConnect();

    fireEvent.change(screen.getByLabelText(/connection string/i), {
      target: { value: makeConnectionString() },
    });
    fireEvent.click(screen.getByRole("button", { name: /^connect$/i }));

    expect(
      await screen.findByRole("heading", { name: "Notes" }),
    ).toBeInTheDocument();
  });

  it("shows a malformed-string error without a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderConnect();

    fireEvent.change(screen.getByLabelText(/connection string/i), {
      target: { value: "not-a-connection-string" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^connect$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /doesn't look like a stratofold connection string/i,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows an unauthorized error inline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ message: "rejected" }, 401)),
    );
    renderConnect();

    fireEvent.change(screen.getByLabelText(/connection string/i), {
      target: { value: makeConnectionString() },
    });
    fireEvent.click(screen.getByRole("button", { name: /^connect$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /access token was rejected/i,
    );
    expect(
      screen.getByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
  });
});
