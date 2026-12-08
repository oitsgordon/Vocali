"use client";

import { useEffect } from "react";
import { isSwipeBackEnabled } from "@/lib/nativeFeel";

/** How close to the left edge a swipe has to start, in CSS pixels. */
export const swipeEdgeWidth = 28;

/**
 * Decide what a finished swipe means. Commit when the page was dragged
 * past a third of the screen, or flicked quickly to the right.
 */
export function shouldCompleteSwipe({
  dx,
  elapsedMs,
  width,
}: {
  dx: number;
  elapsedMs: number;
  width: number;
}) {
  if (dx <= 0) return false;
  const velocity = dx / Math.max(1, elapsedMs);
  return dx > width / 3 || (dx > 40 && velocity > 0.45);
}

/** The screen's own back control: a link or button marked data-swipe-back. */
export function findBackControl(root: ParentNode = document) {
  const controls = root.querySelectorAll<HTMLElement>("[data-swipe-back]");
  for (const control of controls) {
    if (control.matches(":disabled")) continue;
    if (control.getClientRects().length === 0) continue;
    return control;
  }
  return null;
}

function hasOpenDialog() {
  return Boolean(document.querySelector('[aria-modal="true"]'));
}

const settle = "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * iOS-style swipe from the left edge to go back. It works on every screen
 * that shows a back button, and does exactly what that button does, so a
 * screen's own rules (like "leave this rep?") still apply. Tab screens have
 * no back button, so they don't swipe, like iOS.
 */
export function SwipeBackGesture() {
  useEffect(() => {
    let start: { x: number; y: number; time: number } | null = null;
    let control: HTMLElement | null = null;
    let surface: HTMLElement | null = null;
    let dragging = false;
    let dx = 0;

    function setOffset(offset: number, transition: string) {
      if (!surface) return;
      surface.style.transition = transition;
      surface.style.transform = offset ? `translateX(${offset}px)` : "";
      surface.style.boxShadow = offset ? "-12px 0 32px rgb(7 50 71 / 0.12)" : "";
    }

    function reset() {
      start = null;
      control = null;
      surface = null;
      dragging = false;
      dx = 0;
    }

    function onTouchStart(event: TouchEvent) {
      if (event.touches.length !== 1 || !isSwipeBackEnabled() || hasOpenDialog()) return;
      const touch = event.touches[0];
      if (touch.clientX > swipeEdgeWidth) return;
      control = findBackControl();
      if (!control) return;
      surface = document.querySelector<HTMLElement>("[data-swipe-surface]");
      start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
    }

    function onTouchMove(event: TouchEvent) {
      if (!start) return;
      const touch = event.touches[0];
      const moveX = touch.clientX - start.x;
      const moveY = touch.clientY - start.y;

      if (!dragging) {
        // A mostly vertical move is a scroll, not a swipe.
        if (Math.abs(moveY) > 10 && Math.abs(moveY) > Math.abs(moveX)) {
          reset();
          return;
        }
        if (moveX < 8) return;
        dragging = true;
      }

      event.preventDefault();
      dx = Math.max(0, moveX);
      setOffset(dx, "none");
    }

    function onTouchEnd(event: TouchEvent) {
      if (!start || !dragging || !control) {
        reset();
        return;
      }

      const target = control;
      const width = window.innerWidth;
      const done = shouldCompleteSwipe({
        dx,
        elapsedMs: event.timeStamp - start.time,
        width,
      });

      if (!done) {
        setOffset(0, settle);
        reset();
        return;
      }

      // A link leaves the screen, so slide the page away first. A button
      // may ask "are you sure?", so the page springs back instead.
      if (target instanceof HTMLAnchorElement) {
        const page = surface;
        setOffset(width, "transform 180ms ease-out");
        window.setTimeout(() => target.click(), 170);
        // If the link didn't leave this screen, bring the page back.
        window.setTimeout(() => {
          if (page?.isConnected) {
            page.style.transition = settle;
            page.style.transform = "";
            page.style.boxShadow = "";
          }
        }, 900);
      } else {
        setOffset(0, settle);
        target.click();
      }
      reset();
    }

    function onTouchCancel() {
      setOffset(0, settle);
      reset();
    }

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd);
    document.addEventListener("touchcancel", onTouchCancel);

    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchCancel);
    };
  }, []);

  return null;
}
