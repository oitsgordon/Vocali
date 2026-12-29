"use client";

import { useEffect } from "react";
import {
  disableNativeSwipeBack,
  hideKeyboardAccessoryBar,
  setStatusBarOnDark,
} from "@/lib/nativeFeel";
import { ScrollMemory } from "@/components/layout/ScrollMemory";
import { SwipeBackGesture } from "@/components/layout/SwipeBackGesture";

/**
 * One-time native setup for the iOS app. Vocali is light only, so the
 * status bar keeps dark text even when the iPhone is in dark mode.
 */
export function NativeShell() {
  useEffect(() => {
    setStatusBarOnDark(false);
    hideKeyboardAccessoryBar();
    disableNativeSwipeBack();
  }, []);

  return (
    <>
      <SwipeBackGesture />
      <ScrollMemory />
    </>
  );
}
