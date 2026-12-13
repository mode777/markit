import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "./AppRoutes";
import { ConnectionProvider } from "../features/connection/ConnectionProvider";
import { PreferencesProvider } from "../features/preferences/PreferencesProvider";
import { InstallProvider } from "../features/pwa/InstallProvider";
import { testConnection } from "../test/connectionFixture";

function renderAt(path: string, connected = false) {
  return render(
    <PreferencesProvider>
      <InstallProvider>
        <MemoryRouter initialEntries={[path]}>
          <ConnectionProvider initialConnection={connected ? testConnection : null}>
            <AppRoutes />
          </ConnectionProvider>
        </MemoryRouter>
      </InstallProvider>
    </PreferencesProvider>,
  );
}

describe("AppRoutes", () => {
  it("redirects the root to connect when disconnected", () => {
    renderAt("/");

    expect(
      screen.getByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
  });

  it("protects library and settings routes when disconnected", () => {
    const { unmount } = renderAt("/browse");
    expect(
      screen.getByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
    unmount();

    renderAt("/settings");
    expect(
      screen.getByRole("heading", { name: /connect your notes/i }),
    ).toBeInTheDocument();
  });

  it("shows the library and settings when connected", () => {
    const { unmount } = renderAt("/browse", true);
    expect(
      screen.getByRole("heading", { name: /notes/i }),
    ).toBeInTheDocument();
    unmount();

    renderAt("/settings", true);
    expect(
      screen.getByRole("heading", { name: /settings/i }),
    ).toBeInTheDocument();
  });
});
