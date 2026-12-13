import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "../../app/AppRoutes";
import {
  connectionStorageKey,
  readingStateStorageKey,
  writeConnection,
} from "../../lib/storage/connection";
import { testConnection } from "../../test/connectionFixture";
import { ConnectionProvider } from "../connection/ConnectionProvider";
import { PreferencesProvider } from "../preferences/PreferencesProvider";
import { InstallProvider } from "../pwa/InstallProvider";

function renderSettings(role: "viewer" | "editor" = "editor") {
  const connection = { ...testConnection, role };
  writeConnection(connection);
  window.localStorage.setItem(readingStateStorageKey, "{}");

  return render(
    <PreferencesProvider>
      <InstallProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <ConnectionProvider initialConnection={connection}>
            <AppRoutes />
          </ConnectionProvider>
        </MemoryRouter>
      </InstallProvider>
    </PreferencesProvider>,
  );
}

describe("SettingsScreen", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows the vdir and editor role", () => {
    renderSettings("editor");

    expect(screen.getByText("Notes")).toBeInTheDocument();
    expect(screen.getByText("Editor")).toBeInTheDocument();
  });

  it("shows the viewer role", () => {
    renderSettings("viewer");

    expect(screen.getByText("Viewer")).toBeInTheDocument();
  });

  it("changes and persists reading preferences", () => {
    renderSettings();

    expect(screen.getByText("19 px")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /increase text size/i }),
    );
    expect(screen.getByText("20 px")).toBeInTheDocument();
    expect(
      document.documentElement.style.getPropertyValue("--reading-size"),
    ).toBe("1.25rem");

    fireEvent.click(screen.getByRole("radio", { name: "Airy" }));
    expect(screen.getByRole("radio", { name: "Airy" })).toBeChecked();
    expect(
      document.documentElement.style.getPropertyValue("--reading-leading"),
    ).toBe("1.85");

    const stored = JSON.parse(
      window.localStorage.getItem("markit.prefs.v1") ?? "{}",
    ) as { textSize: number; lineHeight: number };
    expect(stored).toEqual({ textSize: 20, lineHeight: 1.85 });
  });

  it("disconnects and returns to connect", async () => {
    renderSettings();

    fireEvent.click(screen.getByRole("button", { name: /^disconnect$/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /disconnect device/i }),
    );

    expect(
      await screen.findByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(connectionStorageKey)).toBeNull();
    expect(window.localStorage.getItem(readingStateStorageKey)).toBeNull();
  });
});
