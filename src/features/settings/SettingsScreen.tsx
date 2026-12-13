import { useState } from "react";
import { Navigate, Link, useNavigate } from "react-router-dom";
import {
  LINE_HEIGHTS,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
} from "../../lib/storage/preferences";
import { useConnection } from "../connection/useConnection";
import { InstallSection } from "../pwa/InstallSection";
import { usePreferences } from "../preferences/usePreferences";
import "./SettingsScreen.css";

const lineHeightLabels: Record<number, string> = {
  1.45: "Compact",
  1.65: "Comfortable",
  1.85: "Airy",
};

export function SettingsScreen() {
  const { connection, disconnect } = useConnection();
  const { preferences, setTextSize, setLineHeight } = usePreferences();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  if (!connection) {
    return <Navigate to="/connect" replace />;
  }

  const onDisconnect = () => {
    disconnect();
    navigate("/connect", { replace: true });
  };

  return (
    <div className="screen">
      <header className="screen__header">
        <Link className="back-link" to="/browse">
          ‹ Library
        </Link>
        <span className="eyebrow">Settings</span>
      </header>

      <main className="screen__main">
        <h1 className="screen__title">Settings</h1>

        <section className="settings-section" aria-labelledby="connection-title">
          <h2 id="connection-title">Connection</h2>
          <dl className="settings-list">
            <div className="settings-row">
              <dt>Virtual directory</dt>
              <dd>{connection.vdirName}</dd>
            </div>
            <div className="settings-row">
              <dt>Role</dt>
              <dd>
                <span className="badge">
                  {connection.role === "editor" ? "Editor" : "Viewer"}
                </span>
              </dd>
            </div>
          </dl>
          <p className="hint">
            The access token is stored on this device. Disconnecting removes it.
          </p>

          {confirming ? (
            <div className="settings-confirm" role="group" aria-label="Confirm disconnect">
              <p>Remove this connection from this device?</p>
              <div className="settings-actions">
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="button button--danger"
                  onClick={onDisconnect}
                >
                  Disconnect device
                </button>
              </div>
            </div>
          ) : (
            <div className="settings-actions">
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setConfirming(true)}
              >
                Disconnect
              </button>
            </div>
          )}
        </section>

        <section className="settings-section" aria-labelledby="reading-title">
          <h2 id="reading-title">Reading</h2>
          <div className="settings-row">
            <span>Text size</span>
            <span className="text-size-control">
              <button
                type="button"
                className="text-size-step"
                aria-label="Decrease text size"
                onClick={() => setTextSize(preferences.textSize - 1)}
                disabled={preferences.textSize <= TEXT_SIZE_MIN}
              >
                A−
              </button>
              <output className="text-size-value" aria-live="polite">
                {preferences.textSize} px
              </output>
              <button
                type="button"
                className="text-size-step"
                aria-label="Increase text size"
                onClick={() => setTextSize(preferences.textSize + 1)}
                disabled={preferences.textSize >= TEXT_SIZE_MAX}
              >
                A+
              </button>
            </span>
          </div>

          <fieldset className="settings-choice">
            <legend>Line height</legend>
            {LINE_HEIGHTS.map((value) => (
              <label className="choice-option" key={value}>
                <input
                  type="radio"
                  name="line-height"
                  value={value}
                  checked={preferences.lineHeight === value}
                  onChange={() => setLineHeight(value)}
                />
                {lineHeightLabels[value]}
              </label>
            ))}
          </fieldset>

          <p className="settings-preview">
            The page is not the problem; the habit is.
          </p>
        </section>

        <InstallSection />

        <section className="settings-section" aria-labelledby="about-title">
          <h2 id="about-title">About</h2>
          <p className="hint">
            MarkIt reads Markdown from Stratofold. Highlights are stored in your
            Markdown files.
          </p>
        </section>
      </main>
    </div>
  );
}
