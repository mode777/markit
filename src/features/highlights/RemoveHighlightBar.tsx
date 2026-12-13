import type { CSSProperties } from "react";
import "./HighlightBar.css";

export function RemoveHighlightBar({
  style,
  saving,
  online,
  error,
  errorAction,
  onRemove,
  onCancel,
}: {
  style?: CSSProperties;
  saving: boolean;
  online: boolean;
  error: string | null;
  errorAction?: { label: string; onClick: () => void };
  onRemove: () => void;
  onCancel: () => void;
}) {
  const message = error
    ? error
    : online
      ? "Remove this highlight?"
      : "Highlights need a connection.";

  return (
    <div
      className="selection-bar"
      role="toolbar"
      aria-label="Highlight actions"
      style={style}
      onPointerDown={(event) => event.preventDefault()}
    >
      <p className={error ? "selection-bar__error" : "selection-bar__hint"}>
        {message}
      </p>
      <div className="selection-bar__actions">
        <button
          type="button"
          className="button button--secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="button button--danger selection-bar__primary"
          onClick={onRemove}
          disabled={saving || !online}
        >
          {saving ? "Removing…" : "Remove highlight"}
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
