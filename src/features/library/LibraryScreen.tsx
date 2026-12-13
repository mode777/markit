import { useEffect, useRef, useState, type TouchEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import type { LsEntry } from "@stratofold/client";
import { useConnection } from "../connection/useConnection";
import {
  readLibraryScroll,
  writeLibraryScroll,
} from "../../lib/storage/libraryScroll";
import {
  cacheListing,
  readCachedListing,
} from "../../lib/storage/listingCache";
import { toLibraryError, type LibraryError } from "./errors";
import {
  breadcrumbs,
  browseHref,
  displayTitle,
  isMarkdownFile,
  joinVirtualPath,
  lastPathSegment,
  normalizeVirtualPath,
  parentVirtualPath,
  readHref,
} from "./paths";
import "./LibraryScreen.css";

const PULL_THRESHOLD = 64;

type LoadState = {
  path: string;
  status: "loading" | "ready" | "error";
  entries: LsEntry[];
  error: LibraryError | null;
  cached: boolean;
};

function formatModified(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

function sortAndFilter(entries: LsEntry[]): LsEntry[] {
  return entries
    .filter((entry) => entry.dir || isMarkdownFile(entry.name))
    .sort((left, right) => {
      if (left.dir !== right.dir) return left.dir ? -1 : 1;
      return left.name.localeCompare(right.name, undefined, {
        sensitivity: "base",
      });
    });
}

export function LibraryScreen() {
  const { connection, client } = useConnection();
  const [searchParams] = useSearchParams();
  const path = normalizeVirtualPath(searchParams.get("path") ?? "");
  const [state, setState] = useState<LoadState>({
    path,
    status: "loading",
    entries: [],
    error: null,
    cached: false,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const pullStart = useRef<number | null>(null);
  const pathRef = useRef(path);
  const suspendedScroll = useRef(false);

  useEffect(() => {
    pathRef.current = path;
    suspendedScroll.current = false;
  }, [path]);

  const rootLabel = connection?.vdirName ?? "Notes";
  const vdirId = connection?.vdirId;
  const currentLabel = lastPathSegment(path) || rootLabel;
  const trail = breadcrumbs(path, rootLabel);

  const loading = state.path !== path || state.status === "loading";
  const error = state.path === path ? state.error : null;
  const entries = state.path === path ? state.entries : [];

  useEffect(() => {
    let cancelled = false;
    if (!client) return;

    client
      .list(path)
      .then((nextEntries) => {
        const sorted = sortAndFilter(nextEntries);
        if (!cancelled) {
          setState({
            path,
            status: "ready",
            entries: sorted,
            error: null,
            cached: false,
          });
        }
        if (vdirId) {
          void cacheListing({ vdirId, path, entries: sorted });
        }
      })
      .catch(async (caught: unknown) => {
        if (cancelled) return;

        const nextError = toLibraryError(caught);
        const canUseCache =
          Boolean(vdirId) &&
          (navigator.onLine === false || nextError.action === "retry");

        if (canUseCache && vdirId) {
          const cached = await readCachedListing(vdirId, path);
          if (cancelled) return;
          if (cached) {
            setState({
              path,
              status: "ready",
              entries: sortAndFilter(cached.entries),
              error: null,
              cached: true,
            });
            return;
          }
        }

        setState({
          path,
          status: "error",
          entries: [],
          error: nextError,
          cached: false,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [client, path, vdirId]);

  const refresh = async () => {
    if (!client || refreshing || loading) return;

    setRefreshing(true);
    setState((previous) =>
      previous.path === path ? { ...previous, error: null } : previous,
    );

    try {
      const nextEntries = sortAndFilter(await client.list(path));
      if (pathRef.current !== path) return;
      setState({
        path,
        status: "ready",
        entries: nextEntries,
        error: null,
        cached: false,
      });
      if (vdirId) {
        void cacheListing({ vdirId, path, entries: nextEntries });
      }
    } catch (caught) {
      if (pathRef.current !== path) return;
      const nextError = toLibraryError(caught);
      setState((previous) =>
        previous.path === path
          ? {
              ...previous,
              status: previous.entries.length > 0 ? "ready" : "error",
              error: nextError,
            }
          : previous,
      );
    } finally {
      if (pathRef.current === path) setRefreshing(false);
    }
  };

  const pullLabel =
    pullDistance >= PULL_THRESHOLD ? "Release to refresh" : "Pull to refresh";

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (refreshing || loading) return;
    if (window.scrollY > 0) return;
    pullStart.current = event.touches[0]?.clientY ?? null;
  };

  const onTouchMove = (event: TouchEvent<HTMLElement>) => {
    if (pullStart.current === null) return;
    const currentY = event.touches[0]?.clientY ?? pullStart.current;
    const delta = currentY - pullStart.current;
    setPullDistance(delta > 0 ? Math.min(delta, 96) : 0);
  };

  const onTouchEnd = () => {
    if (pullDistance >= PULL_THRESHOLD) void refresh();
    pullStart.current = null;
    setPullDistance(0);
  };

  const parentPath = parentVirtualPath(path);
  const parentLabel = lastPathSegment(parentPath) || rootLabel;
  const hasEntries = entries.length > 0;

  const suspendScroll = () => {
    suspendedScroll.current = true;
    if (vdirId) writeLibraryScroll(vdirId, path, window.scrollY);
  };

  useEffect(() => {
    if (!vdirId) return;
    let frame = 0;

    const save = () => {
      frame = 0;
      if (suspendedScroll.current) return;
      writeLibraryScroll(vdirId, path, window.scrollY);
    };

    const onScroll = () => {
      if (suspendedScroll.current) return;
      if (!frame) frame = requestAnimationFrame(save);
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      if (!suspendedScroll.current) {
        writeLibraryScroll(vdirId, path, window.scrollY);
      }
    };
  }, [vdirId, path]);

  useEffect(() => {
    if (!vdirId || state.path !== path || state.status === "loading") return;
    const offset = readLibraryScroll(vdirId, path);
    if (offset <= 0) return;

    const frame = requestAnimationFrame(() => window.scrollTo(0, offset));
    return () => cancelAnimationFrame(frame);
  }, [vdirId, path, state.path, state.status]);

  if (!client) {
    return <Navigate to="/connect" replace />;
  }

  return (
    <div className="screen library">
      <header className="screen__header">
        {path ? (
          <Link
            className="back-link"
            to={browseHref(parentPath)}
            onClick={suspendScroll}
          >
            ‹ {parentLabel}
          </Link>
        ) : (
          <span className="eyebrow">MarkIt</span>
        )}

        <div className="library__actions">
          <button
            type="button"
            className={`button button--quiet library__refresh${
              refreshing ? " is-spinning" : ""
            }`}
            onClick={() => void refresh()}
            aria-label="Refresh folder"
            aria-busy={refreshing}
            disabled={refreshing || loading}
          >
            ↻
          </button>
          <Link
            className="button button--quiet"
            to="/settings"
            onClick={suspendScroll}
          >
            Settings
          </Link>
        </div>
      </header>

      <main
        className="screen__main library__main"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <div className="library__pull" aria-live="polite">
          {pullDistance > 0 ? pullLabel : null}
        </div>

        <nav className="library__breadcrumb" aria-label="Breadcrumb">
          {trail.map((item, index) => {
            const current = index === trail.length - 1;
            return (
              <span className="library__crumb" key={item.path || "root"}>
                {index > 0 ? (
                  <span className="library__crumb-separator" aria-hidden="true">
                    /
                  </span>
                ) : null}
                {current ? (
                  <span aria-current="page">{item.label}</span>
                ) : (
                  <Link to={browseHref(item.path)} onClick={suspendScroll}>
                    {item.label}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>

        <h1 className="library__title">{currentLabel}</h1>
        {state.cached ? (
          <p className="library__cached" aria-live="polite">
            Cached listing
          </p>
        ) : null}

        {error && hasEntries ? (
          <div className="library__inline-error">
            <p className="error-box" role="alert">
              {error.message}
            </p>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void refresh()}
            >
              Retry
            </button>
          </div>
        ) : null}

        <div className="sr-only" aria-live="polite">
          {refreshing ? "Refreshing folder" : ""}
        </div>

        {loading && !hasEntries ? (
          <p className="library__status" aria-live="polite">
            Opening folder…
          </p>
        ) : null}

        {!loading && !hasEntries && !error ? (
          <p className="library__empty">No Markdown here.</p>
        ) : null}

        {hasEntries ? (
          <ul className="entry-list">
            {entries.map((entry) => {
              const href = entry.dir
                ? browseHref(joinVirtualPath(path, entry.name))
                : readHref(joinVirtualPath(path, entry.name));

              return (
                <li key={`${entry.dir ? "dir" : "file"}:${entry.name}`}>
                  <Link className="entry-link" to={href} onClick={suspendScroll}>
                    <span className="entry-title">
                      {entry.dir ? entry.name : displayTitle(entry.name)}
                    </span>
                    {entry.dir ? (
                      <span className="entry-chevron" aria-hidden="true">
                        ›
                      </span>
                    ) : (
                      <span className="entry-meta">
                        {formatModified(entry.modtime)}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}

        {!loading && error && !hasEntries ? (
          <div className="library__error">
            <p className="error-box" role="alert">
              {error.message}
            </p>
            <div className="library__error-actions">
              {error.action === "settings" ? (
                <Link className="button button--secondary" to="/settings">
                  Open settings
                </Link>
              ) : null}
              {error.action === "root" ? (
                <Link className="button button--secondary" to="/browse">
                  Go to root
                </Link>
              ) : null}
              <button
                type="button"
                className="button button--secondary"
                onClick={() => void refresh()}
              >
                Retry
              </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
