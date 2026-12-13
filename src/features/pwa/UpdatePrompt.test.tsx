import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { UpdatePrompt } from "./UpdatePrompt";

const pwa = vi.hoisted(() => ({
  needRefresh: true,
  setNeedRefresh: vi.fn(),
  updateServiceWorker: vi.fn(async () => undefined),
}));

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({
    needRefresh: [pwa.needRefresh, pwa.setNeedRefresh],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: pwa.updateServiceWorker,
  }),
}));

describe("UpdatePrompt", () => {
  beforeEach(() => {
    pwa.needRefresh = true;
    pwa.setNeedRefresh.mockClear();
    pwa.updateServiceWorker.mockClear();
  });

  it("shows a banner for a waiting worker and updates on acceptance", () => {
    render(<UpdatePrompt />);

    expect(screen.getByText(/new version is available/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Update" }));
    expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it("dismisses without activating on Later", () => {
    render(<UpdatePrompt />);

    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(pwa.setNeedRefresh).toHaveBeenCalledWith(false);
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled();
  });

  it("renders nothing without a waiting worker", () => {
    pwa.needRefresh = false;
    render(<UpdatePrompt />);

    expect(screen.queryByText(/new version is available/i)).toBeNull();
  });
});
