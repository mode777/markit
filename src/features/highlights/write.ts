import { StratofoldClient, StratofoldError } from "@stratofold/client";
import {
  HighlightPlanError,
  prepareHighlight,
  type SourceRange,
} from "./plan";

export type HighlightWriteErrorKind =
  | "offline"
  | "unauthorized"
  | "forbidden"
  | "notfound"
  | "conflict"
  | "stale"
  | "network"
  | "server"
  | "verify";

const messages: Record<HighlightWriteErrorKind, string> = {
  offline: "Highlights need a connection.",
  unauthorized: "Your access token has expired or was revoked.",
  forbidden: "This token can read but not change files.",
  notfound: "That note is no longer there.",
  conflict: "This note changed on the server. Reload to see the latest.",
  stale: "This note changed on the server. Reload to see the latest.",
  network: "Stratofold isn't responding. Try again.",
  server: "Stratofold couldn't save the highlight. Try again.",
  verify: "This selection can't be mapped safely.",
};

export class HighlightWriteError extends Error {
  readonly kind: HighlightWriteErrorKind;

  constructor(kind: HighlightWriteErrorKind, message = messages[kind]) {
    super(message);
    this.name = "HighlightWriteError";
    this.kind = kind;
  }
}

export function highlightWriteMessage(kind: HighlightWriteErrorKind): string {
  return messages[kind];
}

function toWriteError(error: unknown): HighlightWriteError {
  if (error instanceof HighlightWriteError) return error;
  if (error instanceof HighlightPlanError) {
    return new HighlightWriteError("verify");
  }
  if (error instanceof StratofoldError) {
    switch (error.kind) {
      case "unauthorized":
        return new HighlightWriteError("unauthorized");
      case "forbidden":
        return new HighlightWriteError("forbidden");
      case "notfound":
        return new HighlightWriteError("notfound");
      case "conflict":
        return new HighlightWriteError("conflict");
      case "retryable":
        return new HighlightWriteError("network");
      case "server":
        return new HighlightWriteError("server");
      default:
        return new HighlightWriteError("server");
    }
  }
  return new HighlightWriteError("server");
}

const locks = new WeakMap<StratofoldClient, Map<string, Promise<void>>>();

async function withFileLock<T>(
  client: StratofoldClient,
  path: string,
  task: () => Promise<T>,
): Promise<T> {
  let paths = locks.get(client);
  if (!paths) {
    paths = new Map();
    locks.set(client, paths);
  }

  const previous = paths.get(path) ?? Promise.resolve();
  const run = previous.then(task, task);
  const settled = run.then(
    () => undefined,
    () => undefined,
  );
  paths.set(path, settled);

  try {
    return await run;
  } finally {
    if (paths.get(path) === settled) paths.delete(path);
  }
}

export function removeMarkers(
  source: string,
  markerStart: number,
  markerEnd: number,
): string {
  if (
    markerStart < 0 ||
    markerEnd > source.length ||
    markerEnd - markerStart < 4 ||
    source.slice(markerStart, markerStart + 2) !== "==" ||
    source.slice(markerEnd - 2, markerEnd) !== "=="
  ) {
    throw new HighlightWriteError("verify");
  }

  return `${source.slice(0, markerStart)}${source.slice(
    markerStart + 2,
    markerEnd - 2,
  )}${source.slice(markerEnd)}`;
}

async function mutateFile(
  client: StratofoldClient,
  path: string,
  baseSource: string,
  transform: (fresh: string) => string,
): Promise<string> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new HighlightWriteError("offline");
  }

  return withFileLock(client, path, async () => {
    try {
      const stat = await client.stat(path);
      const response = await client.read(path);
      const fresh = await response.text();

      if (fresh !== baseSource) {
        throw new HighlightWriteError("stale");
      }

      const next = transform(fresh);
      if (next === fresh) return fresh;

      await client.upload(
        path,
        new Blob([next], { type: "text/markdown;charset=utf-8" }),
        { ifVersion: stat.version },
      );
      return next;
    } catch (error) {
      throw toWriteError(error);
    }
  });
}

export async function createHighlights(
  client: StratofoldClient,
  path: string,
  ranges: SourceRange[],
  baseSource: string,
): Promise<string> {
  return mutateFile(client, path, baseSource, (fresh) => {
    const prepared = prepareHighlight(fresh, ranges);
    return prepared.next;
  });
}

export async function deleteHighlight(
  client: StratofoldClient,
  path: string,
  markerStart: number,
  markerEnd: number,
  baseSource: string,
): Promise<string> {
  return mutateFile(client, path, baseSource, (fresh) =>
    removeMarkers(fresh, markerStart, markerEnd),
  );
}
