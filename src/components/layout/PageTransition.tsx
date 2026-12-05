"use client";

import * as React from "react";
import type { ComponentType, ReactNode } from "react";

/**
 * Transition types for links and router calls.
 * forward: deeper into the app, slides in from the right (like an iOS push).
 * back: returning, slides in from the left.
 * tab: switching bottom tabs, a quick cross-fade.
 * Browser back (and the iOS edge swipe) carries no type, so it does not
 * animate here; the native gesture brings its own animation.
 */
export const navForward = ["nav-forward"];
export const navBack = ["nav-back"];
export const navTab = ["nav-tab"];

const byType = {
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  "nav-tab": "nav-tab",
  default: "none",
};

type ViewTransitionProps = {
  children: ReactNode;
  enter: Record<string, string>;
  exit: Record<string, string>;
  default: string;
};

// Next's App Router ships React canary, which has ViewTransition. Plain
// React (unit tests) does not, so fall back to rendering children.
const ViewTransition = (React as unknown as { ViewTransition?: ComponentType<ViewTransitionProps> }).ViewTransition;

export function PageTransition({ children }: { children: ReactNode }) {
  if (!ViewTransition) return children;

  return (
    <ViewTransition enter={byType} exit={byType} default="none">
      {children}
    </ViewTransition>
  );
}
