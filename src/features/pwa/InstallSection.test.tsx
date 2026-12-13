import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { InstallProvider } from "./InstallProvider";
import { InstallSection } from "./InstallSection";

function renderInstall() {
  return render(
    <InstallProvider>
      <InstallSection />
    </InstallProvider>,
  );
}

function installEvent(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  };
  event.prompt = vi.fn(async () => undefined);
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

describe("install entry", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("offers install when the browser emits the prompt", async () => {
    renderInstall();
    const event = installEvent("accepted");
    window.dispatchEvent(event);

    const button = await screen.findByRole("button", {
      name: /install markit/i,
    });
    expect(event.defaultPrevented).toBe(true);

    fireEvent.click(button);
    await waitFor(() => expect(event.prompt).toHaveBeenCalled());
    expect(
      await screen.findByText(/installed on this device/i),
    ).toBeInTheDocument();
  });

  it("gives iOS instructions without the prompt event", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    );
    renderInstall();

    expect(
      screen.getByText(/Safari or Chrome.*Add to Home Screen/i),
    ).toBeInTheDocument();
  });

  it("gives a browser-menu hint elsewhere", () => {
    renderInstall();

    expect(
      screen.getByText(/Use your browser menu to install/i),
    ).toBeInTheDocument();
  });
});
