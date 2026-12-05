"use client";

import { useEffect } from "react";
import { hideKeyboardAccessoryBar, setStatusBarOnDark } from "@/lib/nativeFeel";

/**
 * One-time native setup for the iOS app. Vocali is light only, so the
 * status bar keeps dark text even when the iPhone is in dark mode.
 */
export function NativeShell() {
  useEffect(() => {
    setStatusBarOnDark(false);
    hideKeyboardAccessoryBar();
  }, []);

  return null;
}
