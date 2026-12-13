import type { CSSProperties } from "react";
import type { SelectionMapping } from "./selection";
import { selectionReasonMessage } from "./selection";
import "./HighlightBar.css";

type HighlightBarProps = {
  mapping: SelectionMapping;
  style?: CSSProperties;
  canWrite: boolean;
  online: boolean;
  saving: boolean;
  error: string | null;
  errorAction?: { label: string; onClick: () => void };
  onHighlight: () => void;
  onCopy: () => void;
};

export function HighlightBar({
  mapping,
  style,
  canWrite,
  online,
  saving,
  error,
  errorAction,
  onHighlight,
  onCopy,
}: HighlightBarProps) {
  const alreadyHighlighted = mapping.ok && mapping.plan.kind === "unchanged";
  const message = error
    ? error
    : !online
      ? "Highlights need a connection."
      : !mapping.ok
        ? selectionReasonMessage(mapping.reason)
        : alreadyHighlighted
          ? selectionReasonMessage("overlap")
          : null;

  return (
    <div
      className="selection-bar"
      role="toolbar"
      aria-label="Selection actions"
      style={style}
      onPointerDown={(event) => event.preventDefault()}
    >
      {message ? (
        <p className={error ? "selection-bar__error" : "selection-bar__hint"}>
          {message}
        </p>
      ) : null}

      <div className="selection-bar__actions">
        {canWrite ? (
          <button
            type="button"
            className="button button--primary selection-bar__primary"
            onClick={onHighlight}
            disabled={!mapping.ok || alreadyHighlighted || !online || saving}
          >
            {saving ? "Saving…" : "Highlight"}
          </button>
        ) : null}
        <button
          type="button"
          className="button button--secondary"
          onClick={onCopy}
        >
          Copy
        </button>
        {errorAction ? (
          <button
            type="button"
            className="button button--quiet"
            onClick={errorAction.onClick}
          >
            {errorAction.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}
