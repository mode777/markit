import { createContext } from "react";

export type InstallState = {
  canInstall: boolean;
  installed: boolean;
  isIos: boolean;
  install: () => Promise<boolean>;
};

export const InstallContext = createContext<InstallState | null>(null);
