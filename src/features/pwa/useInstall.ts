import { useContext } from "react";
import { InstallContext } from "./installContext";

export function useInstall() {
  const value = useContext(InstallContext);
  if (!value) {
    throw new Error("useInstall must be used inside InstallProvider");
  }
  return value;
}
