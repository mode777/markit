import { createContext } from "react";
import type { StratofoldClient } from "@stratofold/client";
import type { StoredConnection } from "../../lib/storage/connection";
import type { ConnectError } from "./errors";

export type ConnectionContextValue = {
  connection: StoredConnection | null;
  client: StratofoldClient | null;
  error: ConnectError | null;
  connect: (connectionString: string) => Promise<StoredConnection>;
  disconnect: () => void;
  clearError: () => void;
};

export const ConnectionContext = createContext<ConnectionContextValue | null>(
  null,
);
