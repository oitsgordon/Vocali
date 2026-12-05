import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMicrophoneAccessHelp,
  requestMicrophoneAccess,
} from "./microphoneAccess";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getMicrophoneAccessHelp", () => {
  it("points iPhone users to the Settings app, not browser settings", () => {
    const help = getMicrophoneAccessHelp("denied", true);

    expect(help).toContain("iPhone Settings");
    expect(help).not.toMatch(/browser/i);
  });

  it("points web users to their browser's site settings", () => {
    expect(getMicrophoneAccessHelp("denied", false)).toContain("site settings");
  });
});

describe("requestMicrophoneAccess", () => {
  it("releases the mic straight away when allowed", async () => {
    const stop = vi.fn();
    vi.stubGlobal("navigator", {
      mediaDevices: {
        getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop }] })),
      },
    });

    await expect(requestMicrophoneAccess()).resolves.toBe("granted");
    expect(stop).toHaveBeenCalledOnce();
  });

  it("reports a blocked mic as denied", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: {
        getUserMedia: vi.fn(async () => {
          throw new DOMException("blocked", "NotAllowedError");
        }),
      },
    });

    await expect(requestMicrophoneAccess()).resolves.toBe("denied");
  });

  it("reports missing recording support", async () => {
    vi.stubGlobal("navigator", {});

    await expect(requestMicrophoneAccess()).resolves.toBe("unsupported");
  });
});
