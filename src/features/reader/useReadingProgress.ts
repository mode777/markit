import { useEffect, useRef, useState } from "react";
import { readProgress, writeProgress } from "../../lib/storage/progress";

const SAVE_DELAY_MS = 160;

function currentRatio(): number {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, window.scrollY / max));
}

export type ReadingProgress = {
  progress: number;
  suspend: () => void;
};

export function useReadingProgress(
  key: string | null,
  ready: boolean,
): ReadingProgress {
  const [progress, setProgress] = useState(0);
  const latestRatio = useRef(0);
  const suspended = useRef(false);

  useEffect(() => {
    if (!key || !ready) return;
    suspended.current = false;

    let scrollFrame = 0;
    let restoreFrame = 0;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    const readerRoot = document.querySelector(".reader");

    const save = () => {
      if (!readerRoot?.isConnected) return;
      writeProgress(key, latestRatio.current);
    };

    const update = () => {
      scrollFrame = 0;
      setProgress(currentRatio());
    };

    const onScroll = () => {
      if (suspended.current || !readerRoot?.isConnected) return;
      if (!scrollFrame) scrollFrame = requestAnimationFrame(update);

      // Persist only a stable position. A navigation that shrinks the page
      // sends a final scroll-to-zero; explicit navigation calls `suspend`
      // before that noise can overwrite the real position.
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveTimer = undefined;
        if (suspended.current) return;
        latestRatio.current = currentRatio();
        save();
      }, SAVE_DELAY_MS);
    };

    const saved = readProgress(key);
    latestRatio.current = saved;
    restoreFrame = requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (saved > 0 && max > 0) {
        window.scrollTo(0, Math.min(saved * max, max));
      }
      update();
    });

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(restoreFrame);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      if (saveTimer) clearTimeout(saveTimer);
      window.removeEventListener("scroll", onScroll);

      if (!suspended.current) {
        // Keep a real position when an unmount clamps scrollY to zero.
        if (latestRatio.current > 0 || readProgress(key) === 0) {
          writeProgress(key, latestRatio.current);
        }
      }
    };
  }, [key, ready]);

  const suspend = () => {
    suspended.current = true;
    if (!key) return;
    const ratio = currentRatio();
    latestRatio.current = ratio;
    writeProgress(key, ratio);
  };

  return { progress: ready ? progress : 0, suspend };
}
