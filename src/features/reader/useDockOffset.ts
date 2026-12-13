import { useEffect } from "react";

/**
 * How far the visual viewport is inset from the bottom of the layout viewport.
 * iOS Safari reports the browser toolbar here; the keyboard uses the same
 * mechanism. The dock is lifted by this amount so it never sits behind the
 * toolbar, while `bottom: 0` remains correct in a standalone PWA.
 */
export function dockOffset(
  innerHeight: number,
  visualHeight: number,
  visualOffsetTop: number,
): number {
  return Math.max(0, Math.round(innerHeight - visualHeight - visualOffsetTop));
}

export function useDockOffset(element: HTMLElement | null): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!element || !viewport) return;

    let frame = 0;
    const apply = () => {
      frame = 0;
      element.style.setProperty(
        "--dock-bottom-offset",
        `${dockOffset(window.innerHeight, viewport.height, viewport.offsetTop)}px`,
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply);
    };

    schedule();
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      element.style.removeProperty("--dock-bottom-offset");
    };
  }, [element]);
}
