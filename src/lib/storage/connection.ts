export type ConnectionRole = "viewer" | "editor";

export type StoredConnection = {
  baseUrl: string;
  vdirId: string;
  token: string;
  vdirName: string;
  role: ConnectionRole;
  savedAt: string;
};

export const connectionStorageKey = "markit.connection.v1";
export const readingStateStorageKey = "markit.progress.v1";
export const libraryScrollStorageKey = "markit.library.scroll.v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHttpOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.username === "" &&
      url.password === "" &&
      (url.pathname === "" || url.pathname === "/") &&
      url.search === "" &&
      url.hash === ""
    );
  } catch {
    return false;
  }
}

export function isStoredConnection(value: unknown): value is StoredConnection {
  if (!isRecord(value)) return false;

  return (
    typeof value.baseUrl === "string" &&
    isHttpOrigin(value.baseUrl) &&
    typeof value.vdirId === "string" &&
    value.vdirId.trim() !== "" &&
    typeof value.token === "string" &&
    value.token.trim() !== "" &&
    typeof value.vdirName === "string" &&
    value.vdirName.trim() !== "" &&
    (value.role === "viewer" || value.role === "editor") &&
    typeof value.savedAt === "string" &&
    value.savedAt.trim() !== ""
  );
}

export function readConnection(
  storage: Storage = window.localStorage,
): StoredConnection | null {
  const raw = storage.getItem(connectionStorageKey);
  if (raw === null) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isStoredConnection(parsed)) return parsed;
  } catch {
    // Corrupt storage is treated as no connection.
  }

  storage.removeItem(connectionStorageKey);
  return null;
}

export function writeConnection(
  connection: StoredConnection,
  storage: Storage = window.localStorage,
): void {
  storage.setItem(connectionStorageKey, JSON.stringify(connection));
}

export function clearConnection(storage: Storage = window.localStorage): void {
  storage.removeItem(connectionStorageKey);
}

export function clearReadingState(
  storage: Storage = window.localStorage,
  session: Storage = window.sessionStorage,
): void {
  storage.removeItem(readingStateStorageKey);
  session.removeItem(libraryScrollStorageKey);
}
