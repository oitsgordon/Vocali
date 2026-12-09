import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("iOS shell", () => {
  it("uses the app's own view controller with the native edge swipe and SwipeBack plugin", () => {
    expect(read("ios/App/App/Base.lproj/Main.storyboard")).toContain('customClass="MainViewController"');
    const delegate = read("ios/App/App/AppDelegate.swift");
    expect(delegate).toContain("UIScreenEdgePanGestureRecognizer");
    expect(delegate).toContain("allowsBackForwardNavigationGestures = false");
    expect(delegate).toContain('jsName = "SwipeBack"');
    for (const method of ["setEnabled", "setState", "capture", "finishBack"]) {
      expect(delegate).toContain(`CAPPluginMethod(name: "${method}"`);
    }
    expect(delegate).toContain('notifyListeners("back"');
  });

  it("lets animations run at 120Hz on ProMotion iPhones", () => {
    const plist = read("ios/App/App/Info.plist");
    expect(plist).toMatch(/<key>CADisableMinimumFrameDurationOnPhone<\/key>\s*<true\/>/);
  });

  it("paints cream behind the web view and fades the splash", () => {
    const config = read("capacitor.config.ts");
    expect(config).toContain('backgroundColor: "#fff8ec"');
    expect(config).toContain("SplashScreen");
  });

  it("bundles the native plugins the web app calls", () => {
    const packageSwift = read("ios/App/CapApp-SPM/Package.swift");
    for (const plugin of [
      "CapacitorHaptics",
      "CapacitorActionSheet",
      "CapacitorStatusBar",
      "CapacitorKeyboard",
      "CapacitorShare",
      "CapacitorSplashScreen",
      "CapacitorCommunityInAppReview",
    ]) {
      expect(packageSwift).toContain(plugin);
    }
  });
});
