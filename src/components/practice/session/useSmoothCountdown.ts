"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export const millisecondsPerSecond = 1000;

function getDisplaySeconds(remainingMs: number) {
  return Math.max(0, Math.ceil(remainingMs / millisecondsPerSecond));
}

/**
 * Counts down and returns the whole seconds left. It re-renders once a
 * second; the exact time left is in remainingMsRef, updated every frame.
 */
export function useSmoothCountdown({
  durationSeconds,
  isActive,
  isPaused,
  onComplete,
  remainingMsRef,
  resetKey,
}: {
  durationSeconds: number;
  isActive: boolean;
  isPaused: boolean;
  onComplete: () => void;
  remainingMsRef: RefObject<number>;
  resetKey: string | number;
}) {
  const durationMs = durationSeconds * millisecondsPerSecond;
  const [displaySeconds, setDisplaySeconds] = useState(durationSeconds);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    remainingMsRef.current = durationMs;
    const resetFrame = window.requestAnimationFrame(() => {
      setDisplaySeconds(getDisplaySeconds(remainingMsRef.current));
    });

    return () => window.cancelAnimationFrame(resetFrame);
  }, [durationMs, remainingMsRef, resetKey]);

  useEffect(() => {
    if (!isActive || isPaused || remainingMsRef.current <= 0) return;

    let lastFrameAt: number | null = null;
    let frame = window.requestAnimationFrame(tick);

    function tick(frameTime: number) {
      const elapsedMs = lastFrameAt === null ? 0 : frameTime - lastFrameAt;
      lastFrameAt = frameTime;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsedMs);
      // React skips the render when the whole second has not changed.
      setDisplaySeconds(getDisplaySeconds(remainingMsRef.current));

      if (remainingMsRef.current <= 0) {
        onCompleteRef.current();
        return;
      }

      frame = window.requestAnimationFrame(tick);
    }

    return () => window.cancelAnimationFrame(frame);
  }, [isActive, isPaused, remainingMsRef, resetKey]);

  return displaySeconds;
}
