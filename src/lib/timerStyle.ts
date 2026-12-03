"use client";

import { useSyncExternalStore } from "react";

// "soft" hides the ticking digits and lets the ring and mascot show time.
// "challenge" keeps the original big countdown numbers.
export type TimerStyle = "soft" | "challenge";

export const DEFAULT_TIMER_STYLE: TimerStyle = "soft";

const timerStyleKey = "vocali:timer-style";
const timerStyleChangedEvent = "vocali:timer-style-changed";

export function getTimerStyle(): TimerStyle {
  if (typeof window === "undefined") {
    return DEFAULT_TIMER_STYLE;
  }

  try {
    const stored = window.localStorage.getItem(timerStyleKey);
    return stored === "challenge" ? "challenge" : DEFAULT_TIMER_STYLE;
  } catch {
    return DEFAULT_TIMER_STYLE;
  }
}

export function setTimerStyle(style: TimerStyle) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(timerStyleKey, style);
    window.dispatchEvent(new Event(timerStyleChangedEvent));
  } catch {
    // Not critical. The session falls back to the soft timer.
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(timerStyleChangedEvent, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(timerStyleChangedEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useTimerStyle(): TimerStyle {
  return useSyncExternalStore(subscribe, getTimerStyle, () => DEFAULT_TIMER_STYLE);
}

type SoftTimerPhase = "planning" | "speaking";

/**
 * Short, calm status line shown instead of the seconds in soft mode.
 * It only changes near the end, so it never feels like a ticking clock.
 */
export function getSoftTimerLabel(phase: SoftTimerPhase, secondsLeft: number) {
  if (phase === "planning") {
    return secondsLeft <= 5 ? "Almost time to speak" : "No rush, think it through";
  }

  return secondsLeft <= 10 ? "Start wrapping up" : "Take your time";
}
