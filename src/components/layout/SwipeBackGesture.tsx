"use client";

import { useEffect } from "react";
import {
  captureScreenForSwipe,
  finishNativeSwipe,
  isSwipeBackEnabled,
  onNativeSwipeBack,
  onSwipeBackAllowedChange,
  sendNativeSwipeState,
  type NativeSwipeResult,
  type NativeSwipeState,
} from "@/lib/nativeFeel";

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

/** Where a back control leads: a link's href, or data-swipe-back-href on a button. */
function backPathOf(control: HTMLElement) {
  const href =
    control instanceof HTMLAnchorElement ? control.getAttribute("href") : control.dataset.swipeBackHref;
  if (!href) return undefined;
  try {
    return new URL(href, window.location.href).pathname;
  } catch {
    return undefined;
  }
}

/** The screen asks "leave?" before going back, so a swipe should not slide it away. */
function asksFirst(control: HTMLElement | null) {
  return control?.dataset.swipeBackConfirm === "true";
}

/** How much of the finger's movement a screen that asks first follows. */
const resistance = 0.25;

/** What the iOS app needs to know to run the native swipe on this screen. */
export function describeSwipeState(): NativeSwipeState {
  const control = findBackControl();
  const backPath = control ? backPathOf(control) : undefined;
  return {
    enabled: Boolean(control) && isSwipeBackEnabled() && !hasOpenDialog(),
    path: window.location.pathname,
    ...(backPath ? { backPath } : {}),
    ...(asksFirst(control) ? { confirms: true } : {}),
  };
}

function nextFrames(count: number) {
  return new Promise<void>((resolve) => {
    const step = (left: number) => {
      if (left <= 0) {
        resolve();
        return;
      }
      window.requestAnimationFrame(() => step(left - 1));
    };
    step(count);
  });
}

/** How long to wait for the previous screen before giving up on a swipe. */
export const nativeBackTimeoutMs = 2000;

/**
 * A native swipe landed: press the screen's back control and report when
 * the previous screen is showing ("done"), or that the screen asked first
 * or did not move ("stayed"). The native side already animated the page
 * away, so the web page transition is skipped.
 */
export async function runNativeBack(): Promise<NativeSwipeResult> {
  const control = findBackControl();
  if (!control || !isSwipeBackEnabled() || hasOpenDialog()) return "stayed";

  const root = document.documentElement;
  const startPath = window.location.pathname;
  const leavesScreen = Boolean(backPathOf(control));
  root.dataset.nativeSwipe = "true";

  try {
    control.click();
    await nextFrames(2);
    if (hasOpenDialog()) return "stayed";
    if (!leavesScreen) return "done";

    const deadline = performance.now() + nativeBackTimeoutMs;
    while (window.location.pathname === startPath) {
      if (performance.now() > deadline) return "stayed";
      await nextFrames(1);
      if (hasOpenDialog()) return "stayed";
    }
    // Let the new screen paint before the native pictures fade away.
    await nextFrames(2);
    return "done";
  } finally {
    window.setTimeout(() => {
      delete root.dataset.nativeSwipe;
    }, 400);
  }
}

const settle = "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * iOS-style swipe from the left edge to go back. It works on every screen
 * that shows a back button, and does exactly what that button does, so a
 * screen's own rules (like "leave this rep?") still apply. Tab screens have
 * no back button, so they don't swipe, like iOS.
 *
 * In iOS app builds that have it, the swipe runs natively (UIKit, 120Hz)
 * and this component only reports the screen and presses the back button
 * when the swipe lands. Web views cap page drawing at 60fps, so the web
 * swipe below is only the fallback for older app builds and the browser.
 */
export function SwipeBackGesture() {
  useEffect(() => {
    let start: { x: number; y: number; time: number } | null = null;
    let control: HTMLElement | null = null;
    let surface: HTMLElement | null = null;
    let dragging = false;
    let dx = 0;
    let frame = 0;
    // null until the app answers; true when the iOS app runs the swipe natively.
    let native: boolean | null = null;

    function setOffset(offset: number, transition: string) {
      if (!surface) return;
      surface.style.transition = transition;
      surface.style.transform = offset ? `translate3d(${offset}px, 0, 0)` : "";
    }

    // Write the page position once per frame, not once per touch event.
    function scheduleOffset() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (dragging) setOffset(asksFirst(control) ? dx * resistance : dx, "none");
      });
    }

    function reset() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      start = null;
      control = null;
      surface = null;
      dragging = false;
      dx = 0;
    }

    function settleSurface(page: HTMLElement | null, transition = settle) {
      if (!page) return;
      page.style.transition = transition;
      page.style.transform = "";
      window.setTimeout(() => {
        if (page.style.transform) return;
        page.style.willChange = "";
        page.style.boxShadow = "";
      }, 300);
    }

    function onTouchStart(event: TouchEvent) {
      if (native === true) return;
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
        if (surface) {
          surface.style.willChange = "transform";
          surface.style.boxShadow = "-12px 0 32px rgb(7 50 71 / 0.12)";
        }
      }

      event.preventDefault();
      dx = Math.max(0, moveX);
      scheduleOffset();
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
        settleSurface(surface);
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
          if (page?.isConnected) settleSurface(page);
        }, 900);
      } else {
        settleSurface(surface);
        target.click();
      }
      reset();
    }

    function onTouchCancel() {
      settleSurface(surface);
      reset();
    }

    // Native swipe (iOS app builds that have it): keep the app told which
    // screen is showing and where its back button goes.
    let lastSent = "";
    let reportFrame = 0;

    async function report() {
      const state = describeSwipeState();
      const key = JSON.stringify(state);
      if (key === lastSent) return;
      lastSent = key;
      const ok = await sendNativeSwipeState(state);
      if (native === null) {
        native = ok;
        if (!ok) stopNative();
      }
    }

    function scheduleReport() {
      if (reportFrame || native === false) return;
      reportFrame = window.requestAnimationFrame(() => {
        reportFrame = 0;
        void report();
      });
    }

    function onClickCapture(event: MouseEvent) {
      if (native !== true) return;
      const target = event.target instanceof Element ? event.target.closest("a[href], button") : null;
      if (!target) return;
      // A picture of the screen you are leaving, shown under a later swipe back.
      captureScreenForSwipe(window.location.pathname);
    }

    const observer = new MutationObserver(scheduleReport);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-modal", "data-swipe-back", "data-swipe-back-confirm", "data-swipe-back-href", "href"],
    });
    const stopAllowedListener = onSwipeBackAllowedChange(scheduleReport);
    const stopBackListener = onNativeSwipeBack(() => {
      void runNativeBack().then(finishNativeSwipe);
    });
    window.addEventListener("popstate", scheduleReport);
    document.addEventListener("click", onClickCapture, true);
    void report();

    function stopNative() {
      observer.disconnect();
      stopAllowedListener();
      stopBackListener();
      window.removeEventListener("popstate", scheduleReport);
      document.removeEventListener("click", onClickCapture, true);
      if (reportFrame) window.cancelAnimationFrame(reportFrame);
      reportFrame = 0;
    }

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd);
    document.addEventListener("touchcancel", onTouchCancel);

    return () => {
      stopNative();
      if (frame) window.cancelAnimationFrame(frame);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchCancel);
    };
  }, []);

  return null;
}
