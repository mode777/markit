import { useMemo, useState, type ReactNode } from "react";
import {
  parseConnectionString,
  StratofoldClient,
  type TokenInfo,
} from "@stratofold/client";
import {
  clearConnection,
  clearReadingState,
  readConnection,
  writeConnection,
  type StoredConnection,
} from "../../lib/storage/connection";
import { clearVdirDocuments } from "../../lib/storage/documentCache";
import { clearVdirListings } from "../../lib/storage/listingCache";
import { ConnectError, toConnectError } from "./errors";
import {
  ConnectionContext,
  type ConnectionContextValue,
} from "./connectionContext";

function createClient(connection: StoredConnection): StratofoldClient {
  return createClientFromParts(
    connection.baseUrl,
    connection.vdirId,
    connection.token,
  );
}

function createClientFromParts(
  baseUrl: string,
  vdir: string,
  token: string,
): StratofoldClient {
  return new StratofoldClient({
    baseUrl,
    vdir,
    token,
    // Stratofold file responses have no Cache-Control. Without this, a browser
    // can reuse the pre-write body after a highlight and "lose" the mark.
    fetch: (input, init) =>
      fetch(input, { ...init, cache: "no-store" }),
  });
}

export function ConnectionProvider({
  children,
  initialConnection,
}: {
  children: ReactNode;
  initialConnection?: StoredConnection | null;
}) {
  const [connection, setConnection] = useState<StoredConnection | null>(() =>
    initialConnection === undefined ? readConnection() : initialConnection,
  );
  const [error, setError] = useState<ConnectError | null>(null);

  const client = useMemo(
    () => (connection ? createClient(connection) : null),
    [connection],
  );

  const connect = async (
    connectionString: string,
  ): Promise<StoredConnection> => {
    setError(null);

    try {
      const parts = parseConnectionString(connectionString);
      const candidate = createClientFromParts(
        parts.baseUrl,
        parts.vdir,
        parts.token,
      );
      const info: TokenInfo = await candidate.tokenInfo();

      if (info.vdir.id !== parts.vdir) {
        throw new ConnectError(
          "forbidden",
          "This token belongs to a different virtual directory.",
        );
      }

      const next: StoredConnection = {
        baseUrl: parts.baseUrl,
        vdirId: info.vdir.id,
        token: parts.token,
        vdirName: info.vdir.name,
        role: info.role,
        savedAt: new Date().toISOString(),
      };

      writeConnection(next);
      setConnection(next);
      return next;
    } catch (caught) {
      const nextError = toConnectError(caught);
      setError(nextError);
      throw nextError;
    }
  };

  const disconnect = () => {
    const vdirId = connection?.vdirId;
    clearConnection();
    clearReadingState();
    if (vdirId) {
      void clearVdirDocuments(vdirId);
      void clearVdirListings(vdirId);
    }
    setConnection(null);
    setError(null);
  };

  const value: ConnectionContextValue = {
    connection,
    client,
    error,
    connect,
    disconnect,
    clearError: () => setError(null),
  };

  return (
    <ConnectionContext.Provider value={value}>
      {children}
    </ConnectionContext.Provider>
  );
}


