import { useEffect, useState, type MouseEvent } from "react";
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
import { toReaderError, type ReaderError } from "./errors";
import { resolveDocumentLink } from "./links";
import { useReadingProgress } from "./useReadingProgress";
import "./ReaderScreen.css";

type ReaderState = {
  path: string;
  status: "loading" | "ready" | "error";
  document: MarkdownDocument | null;
  error: ReaderError | null;
};

export function ReaderScreen() {
  const { connection, client } = useConnection();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const path = normalizeVirtualPath(searchParams.get("path") ?? "");
  const [state, setState] = useState<ReaderState>({
    path,
    status: "loading",
    document: null,
    error: null,
  });
  const [reloadToken, setReloadToken] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);

  useEffect(() => {
    if (!client || path === "") return;
    let cancelled = false;

    client
      .read(path)
      .then((response) => response.text())
      .then((source) => {
        if (!cancelled) {
          setState({
            path,
            status: "ready",
            document: parseMarkdown(source),
            error: null,
          });
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setState({
            path,
            status: "error",
            document: null,
            error: toReaderError(caught),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, path, reloadToken]);

  const loading = state.path !== path || state.status === "loading";
  const ready = state.path === path && state.status === "ready";
  const markdownDocument = state.path === path ? state.document : null;
  const error = state.path === path ? state.error : null;
  const readingProgress = useReadingProgress(
    ready && connection ? progressKey(connection.vdirId, path) : null,
    ready,
  );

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
    setState({ path, status: "loading", document: null, error: null });
    setReloadToken((value) => value + 1);
  };

  const onArticleClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button, mark, input, select, textarea")) return;
    if (window.getSelection()?.toString()) return;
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
        <article className="reader__article" aria-busy={loading}>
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
    </div>
  );
}
