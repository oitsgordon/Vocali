import { Capacitor, registerPlugin } from "@capacitor/core";
import { ActionSheet, ActionSheetButtonStyle } from "@capacitor/action-sheet";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { InAppReview } from "@capacitor-community/in-app-review";
import { Keyboard } from "@capacitor/keyboard";
import { Share } from "@capacitor/share";
import { StatusBar, Style } from "@capacitor/status-bar";

/**
 * Small native touches for the iOS app. Every call is safe on the web and
 * on older app builds that lack a plugin: it quietly does nothing.
 */

type SwipeBackPlugin = {
  setEnabled(options: { enabled: boolean }): Promise<void>;
};

// Lives in the iOS shell (ios/App/App/AppDelegate.swift).
const SwipeBack = registerPlugin<SwipeBackPlugin>("SwipeBack");

const hapticsKey = "vocali.haptics";
const reviewKey = "vocali.reviewRequested";
export const reviewAfterReps = 5;

function isIosApp() {
  return (
    typeof window !== "undefined" &&
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === "ios"
  );
}

function canUse(plugin: string) {
  return isIosApp() && Capacitor.isPluginAvailable(plugin);
}

async function quietly(task: () => Promise<unknown>) {
  try {
    await task();
  } catch {
    // Missing plugin on an older build, or the OS refused. Not worth surfacing.
  }
}

export function hapticsEnabled() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(hapticsKey) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(hapticsKey, enabled ? "on" : "off");
  } catch {
    // Storage unavailable; the default stays on.
  }
}

export function canUseHaptics() {
  return canUse("Haptics");
}

export type HapticKind =
  | "tap" // recording starts or stops
  | "select" // choosing an option
  | "success" // rep saved, streak day added
  | "warning" // plan time is up
  | "error";

export function haptic(kind: HapticKind) {
  if (!canUse("Haptics") || !hapticsEnabled()) return;

  void quietly(() => {
    switch (kind) {
      case "tap":
        return Haptics.impact({ style: ImpactStyle.Medium });
      case "select":
        return Haptics.selectionChanged();
      case "success":
        return Haptics.notification({ type: NotificationType.Success });
      case "warning":
        return Haptics.notification({ type: NotificationType.Warning });
      case "error":
        return Haptics.notification({ type: NotificationType.Error });
    }
  });
}

let swipeBackAllowed = true;

/**
 * Turn swipe back off while a rep is recording, and on again after.
 * The gesture itself lives in SwipeBackGesture.tsx.
 */
export function setSwipeBackEnabled(enabled: boolean) {
  swipeBackAllowed = enabled;
}

export function isSwipeBackEnabled() {
  return swipeBackAllowed;
}

/**
 * WebKit's own back swipe only walks the web view's history, so it did
 * nothing on screens opened with a redirect or at launch, and it jumped
 * between tabs. Vocali uses its own edge swipe instead, so the native one
 * is switched off.
 */
export function disableNativeSwipeBack() {
  if (!canUse("SwipeBack")) return;
  void quietly(() => SwipeBack.setEnabled({ enabled: false }));
}

/** Light status bar text on dark screens, dark text everywhere else. */
export function setStatusBarOnDark(onDark: boolean) {
  if (!canUse("StatusBar")) return;
  void quietly(() => StatusBar.setStyle({ style: onDark ? Style.Dark : Style.Light }));
}

/** Hide the web "up, down, Done" bar that sits above the iOS keyboard. */
export function hideKeyboardAccessoryBar() {
  if (!canUse("Keyboard")) return;
  void quietly(() => Keyboard.setAccessoryBarVisible({ isVisible: false }));
}

/**
 * Ask with the real iOS action sheet. Returns true to go ahead, false to
 * cancel, or null when the native sheet is not available (use the in-app
 * sheet instead).
 */
export async function confirmWithActionSheet({
  title,
  message,
  confirmLabel,
}: {
  title: string;
  message?: string;
  confirmLabel: string;
}): Promise<boolean | null> {
  if (!canUse("ActionSheet")) return null;

  try {
    const result = await ActionSheet.showActions({
      title,
      message,
      options: [
        { title: confirmLabel, style: ActionSheetButtonStyle.Destructive },
        { title: "Cancel", style: ActionSheetButtonStyle.Cancel },
      ],
    });
    return result.index === 0;
  } catch {
    return null;
  }
}

/** Open the iOS share sheet, or the browser's, if either exists. */
export async function shareText(text: string): Promise<boolean> {
  if (canUse("Share")) {
    try {
      await Share.share({ text });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export function canShare() {
  return (
    canUse("Share") ||
    (typeof navigator !== "undefined" && typeof navigator.share === "function")
  );
}

/**
 * Ask for an App Store rating once, after the user's fifth measured rep.
 * Apple decides whether the prompt actually shows.
 */
export function maybeRequestReview(measuredRepCount: number) {
  if (measuredRepCount < reviewAfterReps || !canUse("InAppReview")) return;

  try {
    if (window.localStorage.getItem(reviewKey)) return;
    window.localStorage.setItem(reviewKey, new Date().toISOString());
  } catch {
    return;
  }

  void quietly(() => InAppReview.requestReview());
}
