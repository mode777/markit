import { StratofoldError } from "@stratofold/client";

export type LibraryErrorAction = "settings" | "root" | "retry";

export type LibraryError = {
  code: "unauthorized" | "forbidden" | "notfound" | "network" | "server" | "unknown";
  message: string;
  action: LibraryErrorAction;
};

export function toLibraryError(error: unknown): LibraryError {
  if (error instanceof StratofoldError) {
    switch (error.kind) {
      case "unauthorized":
        return {
          code: "unauthorized",
          message: "Your access token has expired or was revoked.",
          action: "settings",
        };
      case "forbidden":
        return {
          code: "forbidden",
          message: "This token can't open that folder.",
          action: "root",
        };
      case "notfound":
        return {
          code: "notfound",
          message: "That folder is no longer there.",
          action: "root",
        };
      case "retryable":
        return {
          code: "network",
          message: "Stratofold isn't responding. Check the connection and try again.",
          action: "retry",
        };
      case "server":
        return {
          code: "server",
          message: "Stratofold couldn't open that folder. Try again.",
          action: "retry",
        };
      default:
        return {
          code: "unknown",
          message: "That folder couldn't be opened. Try again.",
          action: "retry",
        };
    }
  }

  return {
    code: "unknown",
    message: "That folder couldn't be opened. Try again.",
    action: "retry",
  };
}
