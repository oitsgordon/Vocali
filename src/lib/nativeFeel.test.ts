// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  native: false,
  impact: vi.fn(async () => undefined),
  notification: vi.fn(async () => undefined),
  selectionStart: vi.fn(async () => undefined),
  selectionChanged: vi.fn(async () => undefined),
  showActions: vi.fn(async () => ({ index: 0 })),
  requestReview: vi.fn(async () => undefined),
  setEnabled: vi.fn(async () => undefined),
  setState: vi.fn(async () => ({ native: true })),
  capture: vi.fn(async () => undefined),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => mocks.native,
    getPlatform: () => (mocks.native ? "ios" : "web"),
    isPluginAvailable: () => mocks.native,
  },
  registerPlugin: () => ({
    setEnabled: mocks.setEnabled,
    setState: mocks.setState,
    capture: mocks.capture,
  }),
}));
vi.mock("@capacitor/haptics", () => ({
  Haptics: {
    impact: mocks.impact,
    notification: mocks.notification,
    selectionStart: mocks.selectionStart,
    selectionChanged: mocks.selectionChanged,
  },
  ImpactStyle: { Medium: "MEDIUM" },
  NotificationType: { Success: "SUCCESS", Warning: "WARNING", Error: "ERROR" },
}));
vi.mock("@capacitor/action-sheet", () => ({
  ActionSheet: { showActions: mocks.showActions },
  ActionSheetButtonStyle: { Destructive: "DESTRUCTIVE", Cancel: "CANCEL" },
}));
vi.mock("@capacitor-community/in-app-review", () => ({
  InAppReview: { requestReview: mocks.requestReview },
}));

import {
  confirmWithActionSheet,
  haptic,
  maybeRequestReview,
  setHapticsEnabled,
  disableNativeSwipeBack,
  captureScreenForSwipe,
  sendNativeSwipeState,
} from "./nativeFeel";

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.native = false;
});

describe("native feel on the web", () => {
  it("does nothing and asks the caller to use the in-app sheet", async () => {
    haptic("tap");
    disableNativeSwipeBack();
    expect(mocks.impact).not.toHaveBeenCalled();
    expect(mocks.setEnabled).not.toHaveBeenCalled();
    expect(await confirmWithActionSheet({ title: "Log out?", confirmLabel: "Log out" })).toBeNull();
  });

  it("uses the web swipe, not the native one", async () => {
    expect(await sendNativeSwipeState({ enabled: true, path: "/settings" })).toBe(false);
    captureScreenForSwipe("/settings");
    expect(mocks.setState).not.toHaveBeenCalled();
    expect(mocks.capture).not.toHaveBeenCalled();
  });
});

describe("native feel in the iOS app", () => {
  beforeEach(() => {
    mocks.native = true;
  });

  it("plays haptics unless the user turned them off", () => {
    haptic("success");
    expect(mocks.notification).toHaveBeenCalledWith({ type: "SUCCESS" });

    setHapticsEnabled(false);
    haptic("tap");
    expect(mocks.impact).not.toHaveBeenCalled();
  });

  it("starts the selection generator before the first selection tick", async () => {
    haptic("select");
    haptic("select");
    await vi.waitFor(() => expect(mocks.selectionChanged).toHaveBeenCalledTimes(2));
    expect(mocks.selectionStart).toHaveBeenCalledOnce();
    expect(mocks.selectionStart.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.selectionChanged.mock.invocationCallOrder[0],
    );
  });

  it("hands the swipe to the native gesture when the app build has it", async () => {
    const state = { enabled: true, path: "/settings", backPath: "/profile" };
    expect(await sendNativeSwipeState(state)).toBe(true);
    expect(mocks.setState).toHaveBeenCalledWith(state);

    // Older app builds don't know setState and keep the web swipe.
    mocks.setState.mockRejectedValueOnce(new Error("not implemented"));
    expect(await sendNativeSwipeState(state)).toBe(false);
  });

  it("turns off WebKit's own back swipe in favour of Vocali's", () => {
    disableNativeSwipeBack();
    expect(mocks.setEnabled).toHaveBeenCalledWith({ enabled: false });
  });

  it("maps the destructive option to a yes", async () => {
    expect(await confirmWithActionSheet({ title: "Log out?", confirmLabel: "Log out" })).toBe(true);
    mocks.showActions.mockResolvedValueOnce({ index: 1 });
    expect(await confirmWithActionSheet({ title: "Log out?", confirmLabel: "Log out" })).toBe(false);
  });

  it("asks for a rating once, from the fifth measured rep", () => {
    maybeRequestReview(4);
    expect(mocks.requestReview).not.toHaveBeenCalled();
    maybeRequestReview(5);
    maybeRequestReview(6);
    expect(mocks.requestReview).toHaveBeenCalledOnce();
  });
});
