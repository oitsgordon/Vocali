"use client";

import type { ReactNode } from "react";

type SmoothTimerRingProps = {
  children?: ReactNode;
  color: string;
  durationSeconds: number;
  isPaused?: boolean;
  /** Change this to start the ring again from empty. */
  resetKey?: string | number;
  className: string;
  trackColor: string;
};

/**
 * A circle that fills over the given time. The browser animates it, so the
 * session screen does not re-render on every frame. The className must
 * position the ring (relative or absolute).
 */
export function SmoothTimerRing({
  children,
  color,
  durationSeconds,
  isPaused = false,
  resetKey,
  className,
  trackColor,
}: SmoothTimerRingProps) {
  return (
    <div className={className} style={{ background: trackColor }}>
      <svg
        key={resetKey}
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="absolute inset-0 h-full w-full -rotate-90"
      >
        <circle
          className="vocali-timer-fill"
          cx="50"
          cy="50"
          r="25"
          pathLength="100"
          fill="none"
          stroke={color}
          strokeWidth="50"
          style={{
            animationDuration: `${durationSeconds}s`,
            animationPlayState: isPaused ? "paused" : "running",
          }}
        />
      </svg>
      {children}
    </div>
  );
}
