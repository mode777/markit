import { useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useConnection } from "./useConnection";
import "./ConnectScreen.css";

export function ConnectScreen() {
  const { connect, connection, error, clearError } = useConnection();
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  if (connection) {
    return <Navigate to="/browse" replace />;
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || value.trim() === "") return;

    setBusy(true);
    try {
      await connect(value);
      navigate("/browse", { replace: true });
    } catch {
      // The provider exposes the actionable error inline.
    } finally {
      setBusy(false);
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim() !== "") {
        setValue(text.trim());
        clearError();
      }
    } catch {
      textareaRef.current?.focus();
    }
  };

  return (
    <main className="connect">
      <div className="connect__inner">
        <p className="eyebrow">MarkIt</p>
        <h1 className="connect__title">Connect your notes.</h1>
        <p className="lede connect__lede">
          Paste the connection string for one Stratofold virtual directory.
        </p>

        <form className="connect__form" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="connection-string">Connection string</label>
            <textarea
              ref={textareaRef}
              id="connection-string"
              className="text-area"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) clearError();
              }}
              placeholder="sfconn_v1_…"
              rows={4}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "connection-error" : "connection-hint"}
            />
          </div>

          {error ? (
            <p id="connection-error" className="error-box" role="alert">
              {error.message}
            </p>
          ) : null}

          <p id="connection-hint" className="hint">
            The access token stays on this device. Disconnect any time in
            Settings.
          </p>

          <div className="connect__actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={pasteFromClipboard}
              disabled={busy}
            >
              Paste
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={busy || value.trim() === ""}
            >
              {busy ? "Connecting…" : "Connect"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
