import { ConfigurationError, StratofoldError } from "@stratofold/client";

export type ConnectErrorCode =
  | "malformed"
  | "unauthorized"
  | "forbidden"
  | "notfound"
  | "network"
  | "server"
  | "unknown";

const messages: Record<ConnectErrorCode, string> = {
  malformed: "That doesn't look like a Stratofold connection string.",
  unauthorized:
    "The access token was rejected. Mint a new token or check its expiry.",
  forbidden: "This token can't access that virtual directory.",
  notfound: "The virtual directory wasn't found. Check the connection string.",
  network: "Stratofold couldn't be reached. Check the connection and try again.",
  server: "Stratofold couldn't finish checking this connection. Try again.",
  unknown: "The connection couldn't be verified. Try again.",
};

export class ConnectError extends Error {
  readonly code: ConnectErrorCode;

  constructor(code: ConnectErrorCode, message = messages[code]) {
    super(message);
    this.name = "ConnectError";
    this.code = code;
  }
}

export function connectErrorMessage(code: ConnectErrorCode): string {
  return messages[code];
}

export function toConnectError(error: unknown): ConnectError {
  if (error instanceof ConnectError) return error;
  if (error instanceof ConfigurationError) return new ConnectError("malformed");
  if (error instanceof StratofoldError) {
    switch (error.kind) {
      case "unauthorized":
        return new ConnectError("unauthorized");
      case "forbidden":
        return new ConnectError("forbidden");
      case "notfound":
        return new ConnectError("notfound");
      case "retryable":
        return new ConnectError("network");
      case "server":
        return new ConnectError("server");
      default:
        return new ConnectError("unknown");
    }
  }
  return new ConnectError("unknown");
}
