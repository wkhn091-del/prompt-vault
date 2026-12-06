"use client";

import { useEffect, useState } from "react";

/** True when the tab is visible and the page is not frozen/hidden. */
export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = () => {
      setVisible(
        typeof document !== "undefined" &&
          document.visibilityState === "visible" &&
          !document.hidden,
      );
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("pagehide", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("pagehide", sync);
    };
  }, []);

  return visible;
}
