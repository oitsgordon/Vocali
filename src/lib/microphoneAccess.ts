"use client";

import { Capacitor } from "@capacitor/core";

export type MicrophoneAccessResult =
  | "granted"
  | "denied"
  | "unsupported"
  | "failed";

export function isNativeIosApp() {
  try {
    return (
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios"
    );
  } catch {
    return false;
  }
}

// Asks for the mic once and releases it straight away, so the permission
// prompt appears before the first rep instead of in the middle of it.
export async function requestMicrophoneAccess(): Promise<MicrophoneAccessResult> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return "unsupported";
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return "granted";
  } catch (error) {
    const isPermissionError =
      error instanceof DOMException &&
      (error.name === "NotAllowedError" || error.name === "SecurityError");

    return isPermissionError ? "denied" : "failed";
  }
}

export function getMicrophoneAccessHelp(
  result: MicrophoneAccessResult | "idle" | "asking",
  isIos = isNativeIosApp(),
) {
  if (result === "unsupported") {
    return isIos
      ? "This version of Vocali can't use the microphone. Update the app from the App Store and try again."
      : "This browser can't record audio. Try Safari or Chrome on a secure https link.";
  }

  if (result === "failed") {
    return "Your microphone didn't start. Close other apps that might be using it, then try again.";
  }

  return isIos
    ? "To turn it on, open the iPhone Settings app, scroll down to Vocali, and switch on Microphone. Then come back and tap Try again."
    : "Allow microphone access in your browser's site settings, then tap Try again.";
}
