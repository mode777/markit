import { useInstall } from "./useInstall";

export function InstallSection() {
  const { canInstall, installed, isIos, install } = useInstall();

  if (installed) {
    return (
      <section className="settings-section" aria-labelledby="install-title">
        <h2 id="install-title">Install</h2>
        <p className="hint">MarkIt is installed on this device.</p>
      </section>
    );
  }

  return (
    <section className="settings-section" aria-labelledby="install-title">
      <h2 id="install-title">Install</h2>
      {canInstall ? (
        <>
          <p className="hint">
            Add MarkIt to your home screen and open it like an app.
          </p>
          <div className="settings-actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void install()}
            >
              Install MarkIt
            </button>
          </div>
        </>
      ) : isIos ? (
        <p className="hint">
          Open this page in Safari or Chrome, tap Share, then choose Add to Home Screen.
        </p>
      ) : (
        <p className="hint">
          Use your browser menu to install MarkIt or add it to your home screen.
        </p>
      )}
    </section>
  );
}
