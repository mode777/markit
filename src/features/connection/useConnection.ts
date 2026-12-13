import { useContext } from "react";
import { ConnectionContext } from "./connectionContext";

export function useConnection() {
  const value = useContext(ConnectionContext);
  if (!value) {
    throw new Error("useConnection must be used inside ConnectionProvider");
  }
  return value;
}
