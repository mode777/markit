import { useRegisterSW } from "virtual:pwa-register/react";
import "./UpdatePrompt.css";

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <aside className="update-prompt" role="status" aria-live="polite">
      <p>A new version is available.</p>
      <div className="update-prompt__actions">
        <button
          type="button"
          className="button button--quiet"
          onClick={() => setNeedRefresh(false)}
        >
          Later
        </button>
        <button
          type="button"
          className="button button--primary"
          onClick={() => void updateServiceWorker(true)}
        >
          Update
        </button>
      </div>
    </aside>
  );
}
