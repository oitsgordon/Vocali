"use client";

import { useEffect } from "react";

/**
 * Asks the device not to auto-lock during a rep, when nobody touches the
 * screen. Does nothing where the Screen Wake Lock API is missing.
 */
export function useKeepAwake(isActive: boolean) {
  useEffect(() => {
    if (!isActive || !("wakeLock" in navigator)) return;

    let lock: WakeLockSentinel | null = null;
    let isDone = false;

    navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        if (isDone) void sentinel.release();
        else lock = sentinel;
      })
      .catch(() => {
        // Low power mode or a hidden page. The rep still works.
      });

    return () => {
      isDone = true;
      void lock?.release().catch(() => undefined);
    };
  }, [isActive]);
}
