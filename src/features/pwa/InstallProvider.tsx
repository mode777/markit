import { useEffect, useState, type ReactNode } from "react";
import { InstallContext, type InstallState } from "./installContext";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  const safariStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  return safariStandalone || displayModeStandalone;
}

function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) &&
    !("MSStream" in window)
  );
}

export function InstallProvider({ children }: { children: ReactNode }) {
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      setPromptEvent(null);
      if (choice.outcome === "accepted") setInstalled(true);
      return choice.outcome === "accepted";
    } catch {
      setPromptEvent(null);
      return false;
    }
  };

  const value: InstallState = {
    canInstall: Boolean(promptEvent) && !installed,
    installed,
    isIos: isIos(),
    install,
  };

  return (
    <InstallContext.Provider value={value}>{children}</InstallContext.Provider>
  );
}
