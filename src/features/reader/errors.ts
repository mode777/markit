import { StratofoldError } from "@stratofold/client";

export type ReaderErrorAction = "settings" | "library" | "retry";

export type ReaderError = {
  message: string;
  action: ReaderErrorAction;
};

export function toReaderError(error: unknown): ReaderError {
  if (error instanceof StratofoldError) {
    switch (error.kind) {
      case "unauthorized":
        return {
          message: "Your access token has expired or was revoked.",
          action: "settings",
        };
      case "forbidden":
        return {
          message: "This token can't open that note.",
          action: "library",
        };
      case "notfound":
        return {
          message: "That note is no longer there.",
          action: "library",
        };
      case "retryable":
        return {
          message: "Stratofold isn't responding. Check the connection and try again.",
          action: "retry",
        };
      case "server":
        return {
          message: "Stratofold couldn't open that note. Try again.",
          action: "retry",
        };
      default:
        return {
          message: "That note couldn't be opened. Try again.",
          action: "retry",
        };
    }
  }

  return {
    message: "That note couldn't be opened. Try again.",
    action: "retry",
  };
}
