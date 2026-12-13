import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { parseMarkdown } from "../../lib/markdown/parse";
import { Markdown } from "../../lib/markdown/Markdown";
import type { MarkdownDocument } from "../../lib/markdown/types";
import { useConnection } from "../connection/useConnection";
import {
  browseHref,
  displayTitle,
  lastPathSegment,
  normalizeVirtualPath,
  parentVirtualPath,
  readHref,
} from "../library/paths";
import { progressKey } from "../../lib/storage/progress";
import {
  cacheDocument,
  readCachedDocument,
} from "../../lib/storage/documentCache";
import { toReaderError, type ReaderError } from "./errors";
import { resolveDocumentLink } from "./links";
import { useReadingProgress } from "./useReadingProgress";
import { HighlightBar } from "../highlights/HighlightBar";
import { RemoveHighlightBar } from "../highlights/RemoveHighlightBar";
import {
  mapSelection,
  type SelectionMapping,
} from "../highlights/selection";
import {
  createHighlights,
  deleteHighlight,
  highlightWriteMessage,
  HighlightWriteError,
  removeMarkers,
} from "../highlights/write";
import { prepareHighlight, type PreparedHighlight } from "../highlights/plan";
import "./ReaderScreen.css";

type ReaderState = {
  path: string;
  status: "loading" | "ready" | "error";
  document: MarkdownDocument | null;
  error: ReaderError | null;
  cached: boolean;
};

type AnchorRect = {
  top: number;
  bottom: number;
};

function actionBarStyle(rect: AnchorRect | null): CSSProperties | undefined {
  if (!rect) return undefined;
  const viewport = window.visualViewport?.height ?? window.innerHeight;
  const gap = 12;
  const estimatedHeight = 104;

  if (rect.bottom + gap + estimatedHeight < viewport - 72) {
    return { top: rect.bottom + gap, bottom: "auto" };
  }

  return { bottom: Math.max(84, viewport - rect.top + gap), top: "auto" };
}

export function ReaderScreen() {
  const { connection, client } = useConnection();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const path = normalizeVirtualPath(searchParams.get("path") ?? "");
  const [state, setState] = useState<ReaderState>({
    path,
    status: "loading",
    cached: false,
    document: null,
    error: null,
  });
  const [reloadToken, setReloadToken] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [selectionMapping, setSelectionMapping] =
    useState<SelectionMapping | null>(null);
  const [selectionAnchor, setSelectionAnchor] = useState<AnchorRect | null>(
    null,
  );
  const [activeHighlight, setActiveHighlight] = useState<{
    markerStart: number;
    markerEnd: number;
    anchor: AnchorRect;
  } | null>(null);
  const [barError, setBarError] = useState<{
    message: string;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const [removeError, setRemoveError] = useState<{
    message: string;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const articleRef = useRef<HTMLElement>(null);
  const lastSelectionTextRef = useRef<string | null>(null);

  const vdirId = connection?.vdirId;

  useEffect(() => {
    if (!client || path === "") return;
    let cancelled = false;

    client
      .read(path)
      .then(async (response) => {
        const source = await response.text();
        const version =
          response.headers.get("ETag")?.replace(/^W\//, "").replace(/"/g, "") ??
          "";

        if (!cancelled) {
          setState({
            path,
            status: "ready",
            cached: false,
            document: parseMarkdown(source),
            error: null,
          });
        }

        if (vdirId) {
          void cacheDocument({ vdirId, path, text: source, version });
        }
      })
      .catch(async (caught: unknown) => {
        if (cancelled) return;

        const readerError = toReaderError(caught);
        const canUseCache =
          Boolean(vdirId) &&
          (navigator.onLine === false || readerError.action === "retry");

        if (canUseCache && vdirId) {
          const cached = await readCachedDocument(vdirId, path);
          if (cancelled) return;
          if (cached) {
            setState({
              path,
              status: "ready",
              cached: true,
              document: parseMarkdown(cached.text),
              error: null,
            });
            return;
          }

          setState({
            path,
            status: "error",
            cached: false,
            document: null,
            error: {
              message: "Not downloaded yet. Connect to read this note.",
              action: "retry",
            },
          });
          return;
        }

        setState({
          path,
          status: "error",
          cached: false,
          document: null,
          error: readerError,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [client, path, reloadToken, vdirId]);

  const loading = state.path !== path || state.status === "loading";
  const ready = state.path === path && state.status === "ready";
  const markdownDocument = state.path === path ? state.document : null;
  const error = state.path === path ? state.error : null;
  const readingProgress = useReadingProgress(
    ready && connection ? progressKey(connection.vdirId, path) : null,
    ready,
  );

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setSelectionMapping(null);
      setSelectionAnchor(null);
      setActiveHighlight(null);
      setBarError(null);
      setRemoveError(null);
      window.getSelection()?.removeAllRanges();
    });
    return () => cancelAnimationFrame(frame);
  }, [path]);

  useEffect(() => {
    if (!markdownDocument || saving) return;
    const article = articleRef.current;
    if (!article) return;

    let frame = 0;
    let clearTimer = 0;

    const cancelClear = () => {
      if (!clearTimer) return;
      window.clearTimeout(clearTimer);
      clearTimer = 0;
    };

    const scheduleClear = () => {
      if (clearTimer) return;
      clearTimer = window.setTimeout(() => {
        clearTimer = 0;
        lastSelectionTextRef.current = null;
        setBarError(null);
        setSelectionMapping(null);
        setSelectionAnchor(null);
      }, 150);
    };

    const update = () => {
      frame = 0;

      let mapping: SelectionMapping;
      try {
        mapping = mapSelection(article, markdownDocument.source);
      } catch {
        // A transient native selection can be unreadable while iOS adjusts
        // handles. Keep the bar briefly instead of crashing the listener.
        scheduleClear();
        return;
      }

      if (
        !mapping.ok &&
        (mapping.reason === "empty" || mapping.reason === "outside")
      ) {
        scheduleClear();
        return;
      }

      cancelClear();

      const selectionText = mapping.ok
        ? mapping.text
        : `${mapping.reason}:${mapping.text}`;
      if (lastSelectionTextRef.current !== selectionText) {
        lastSelectionTextRef.current = selectionText;
        setBarError(null);
      }

      const liveRange = window.getSelection()?.rangeCount
        ? window.getSelection()?.getRangeAt(0)
        : null;
      const rect =
        liveRange && typeof liveRange.getBoundingClientRect === "function"
          ? liveRange.getBoundingClientRect()
          : null;
      setActiveHighlight(null);
      setSelectionAnchor(
        rect ? { top: rect.top, bottom: rect.bottom } : null,
      );
      setSelectionMapping(mapping);
    };
    const onSelectionChange = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("pointerup", onSelectionChange);
    document.addEventListener("touchend", onSelectionChange);
    document.addEventListener("keyup", onSelectionChange);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      cancelClear();
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("pointerup", onSelectionChange);
      document.removeEventListener("touchend", onSelectionChange);
      document.removeEventListener("keyup", onSelectionChange);
    };
  }, [markdownDocument, saving]);

  if (path === "") {
    return <Navigate to="/browse" replace />;
  }

  if (!client) {
    return <Navigate to="/connect" replace />;
  }

  const filename = lastPathSegment(path);
  const parentPath = parentVirtualPath(path);
  const parentLabel = lastPathSegment(parentPath) || connection?.vdirName || "Library";
  const firstChild = markdownDocument?.root.children?.[0];
  const startsWithH1 = firstChild?.type === "heading" && firstChild.depth === 1;

  const retry = () => {
    setState({
      path,
      status: "loading",
      cached: false,
      document: null,
      error: null,
    });
    setReloadToken((value) => value + 1);
  };

  const onArticleClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button, input, select, textarea")) return;
    if (window.getSelection()?.toString()) return;

    const mark = target?.closest<HTMLElement>("mark[data-hl-start][data-hl-end]");
    if (mark) {
      if (connection?.role !== "editor" || saving) return;
      const markerStart = Number(mark.getAttribute("data-hl-start"));
      const markerEnd = Number(mark.getAttribute("data-hl-end"));
      if (!Number.isInteger(markerStart) || !Number.isInteger(markerEnd)) return;
      const rect = mark.getBoundingClientRect();
      setActiveHighlight({
        markerStart,
        markerEnd,
        anchor: { top: rect.top, bottom: rect.bottom },
      });
      setRemoveError(null);
      setSelectionMapping(null);
      setBarError(null);
      window.getSelection()?.removeAllRanges();
      return;
    }

    setChromeVisible((visible) => !visible);
  };

  const onOpenLink = (href: string) => {
    const resolved = resolveDocumentLink(path, href);
    if (!resolved) return;
    readingProgress.suspend();
    navigate(
      resolved.kind === "read"
        ? readHref(resolved.path)
        : browseHref(resolved.path),
    );
  };

  const onBack = () => {
    readingProgress.suspend();
  };

  const copySelection = async () => {
    if (!selectionMapping) return;
    try {
      await navigator.clipboard.writeText(selectionMapping.text);
    } catch {
      setBarError({ message: "Couldn't copy the text." });
    }
  };

  const reloadDocument = () => {
    setSelectionMapping(null);
    setActiveHighlight(null);
    setBarError(null);
    setRemoveError(null);
    window.getSelection()?.removeAllRanges();
    setState({
      path,
      status: "loading",
      cached: false,
      document: null,
      error: null,
    });
    setReloadToken((value) => value + 1);
  };

  const runHighlight = async () => {
    if (
      !client ||
      !selectionMapping?.ok ||
      selectionMapping.plan.kind === "unchanged" ||
      !markdownDocument ||
      selectionMapping.source !== markdownDocument.source ||
      saving ||
      !online
    ) {
      return;
    }

    const baseSource = markdownDocument.source;
    const article = articleRef.current;
    let mapping = selectionMapping;

    if (article) {
      try {
        const live = mapSelection(article, baseSource);
        if (live.ok) mapping = live;
      } catch {
        // Fall back to the mapping captured on the last selectionchange.
      }
    }

    if (!mapping.ok || mapping.plan.kind === "unchanged") {
      if (mapping.ok) setSelectionMapping(mapping);
      return;
    }

    let prepared: PreparedHighlight;
    try {
      prepared = prepareHighlight(baseSource, mapping.ranges);
    } catch {
      setBarError({ message: highlightWriteMessage("verify") });
      return;
    }

    if (prepared.plan.kind === "unchanged") {
      setSelectionMapping(mapping);
      return;
    }

    setSaving(true);
    setBarError(null);
    setState({
      path,
      status: "ready",
      cached: false,
      document: parseMarkdown(prepared.next),
      error: null,
    });

    try {
      const nextSource = await createHighlights(
        client,
        path,
        prepared.ranges,
        baseSource,
      );
      setState({
        path,
        status: "ready",
        cached: false,
        document: parseMarkdown(nextSource),
        error: null,
      });
      if (vdirId) {
        void cacheDocument({ vdirId, path, text: nextSource, version: "" });
      }
      setSelectionMapping(null);
      setSelectionAnchor(null);
      setActiveHighlight(null);
      window.getSelection()?.removeAllRanges();
    } catch (caught) {
      setState({
        path,
        status: "ready",
        cached: false,
        document: parseMarkdown(baseSource),
        error: null,
      });

      const kind =
        caught instanceof HighlightWriteError ? caught.kind : "verify";
      const action =
        kind === "conflict" || kind === "stale"
          ? { label: "Reload", onClick: reloadDocument }
          : kind === "unauthorized"
            ? { label: "Settings", onClick: () => navigate("/settings") }
            : kind === "notfound"
              ? { label: "Library", onClick: () => navigate(browseHref(parentPath)) }
              : undefined;

      setBarError({ message: highlightWriteMessage(kind), action });
    } finally {
      setSaving(false);
    }
  };

  const runRemove = async () => {
    if (
      !client ||
      !activeHighlight ||
      !markdownDocument ||
      saving ||
      !online
    ) {
      return;
    }

    const baseSource = markdownDocument.source;
    const { markerStart, markerEnd } = activeHighlight;
    const optimistic = removeMarkers(baseSource, markerStart, markerEnd);

    setSaving(true);
    setRemoveError(null);
    setState({
      path,
      status: "ready",
      cached: false,
      document: parseMarkdown(optimistic),
      error: null,
    });

    try {
      const nextSource = await deleteHighlight(
        client,
        path,
        markerStart,
        markerEnd,
        baseSource,
      );
      setState({
        path,
        status: "ready",
        cached: false,
        document: parseMarkdown(nextSource),
        error: null,
      });
      if (vdirId) {
        void cacheDocument({ vdirId, path, text: nextSource, version: "" });
      }
      setActiveHighlight(null);
    } catch (caught) {
      setState({
        path,
        status: "ready",
        cached: false,
        document: parseMarkdown(baseSource),
        error: null,
      });
      const kind =
        caught instanceof HighlightWriteError ? caught.kind : "verify";
      const action =
        kind === "conflict" || kind === "stale"
          ? { label: "Reload", onClick: reloadDocument }
          : kind === "unauthorized"
            ? { label: "Settings", onClick: () => navigate("/settings") }
            : kind === "notfound"
              ? { label: "Library", onClick: () => navigate(browseHref(parentPath)) }
              : undefined;
      setRemoveError({ message: highlightWriteMessage(kind), action });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="reader">
      <header
        className={`reader__chrome${chromeVisible ? "" : " is-hidden"}`}
        aria-hidden={!chromeVisible}
        inert={chromeVisible ? undefined : true}
      >
        <Link
          className="reader__back"
          to={browseHref(parentPath)}
          aria-label={`Back to ${parentLabel}`}
          onClick={onBack}
        >
          ‹ <span>{parentLabel}</span>
        </Link>
      </header>

      <main className="reader__main" onClick={onArticleClick}>
        <article className="reader__article" aria-busy={loading} ref={articleRef}>
          {loading ? (
            <p className="reader__status" aria-live="polite">
              Opening note…
            </p>
          ) : null}

          {!loading && error ? (
            <div className="reader__error">
              <p className="error-box" role="alert">
                {error.message}
              </p>
              <div className="reader__error-actions">
                {error.action === "settings" ? (
                  <Link className="button button--secondary" to="/settings">
                    Open settings
                  </Link>
                ) : null}
                {error.action === "library" ? (
                  <Link className="button button--secondary" to={browseHref(parentPath)}>
                    Back to library
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={retry}
                >
                  Retry
                </button>
              </div>
            </div>
          ) : null}

          {!loading && !error && markdownDocument ? (
            <>
              {state.cached ? (
                <p className="reader__cached" aria-live="polite">
                  Offline copy
                </p>
              ) : null}
              {startsWithH1 ? null : (
                <h1 className="reader__title">{displayTitle(filename)}</h1>
              )}
              <Markdown document={markdownDocument} onOpenLink={onOpenLink} />
            </>
          ) : null}
        </article>
      </main>

      <div className="reader__progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${readingProgress.progress})` }} />
      </div>

      {ready && selectionMapping ? (
        <HighlightBar
          mapping={selectionMapping}
          style={actionBarStyle(selectionAnchor)}
          canWrite={connection?.role === "editor"}
          online={online}
          saving={saving}
          error={barError?.message ?? null}
          errorAction={barError?.action}
          onHighlight={() => void runHighlight()}
          onCopy={() => void copySelection()}
        />
      ) : null}

      {ready && activeHighlight && connection?.role === "editor" ? (
        <RemoveHighlightBar
          style={actionBarStyle(activeHighlight.anchor)}
          saving={saving}
          online={online}
          error={removeError?.message ?? null}
          errorAction={removeError?.action}
          onRemove={() => void runRemove()}
          onCancel={() => {
            setActiveHighlight(null);
            setRemoveError(null);
          }}
        />
      ) : null}
    </div>
  );
}