// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TIMER_STYLE,
  getSoftTimerLabel,
  getTimerStyle,
  setTimerStyle,
} from "@/lib/timerStyle";

afterEach(() => window.localStorage.clear());

describe("timer style preference", () => {
  it("defaults to the soft timer", () => {
    expect(DEFAULT_TIMER_STYLE).toBe("soft");
    expect(getTimerStyle()).toBe("soft");
  });

  it("remembers challenge mode", () => {
    setTimerStyle("challenge");
    expect(getTimerStyle()).toBe("challenge");

    setTimerStyle("soft");
    expect(getTimerStyle()).toBe("soft");
  });

  it("ignores unknown stored values", () => {
    window.localStorage.setItem("vocali:timer-style", "turbo");
    expect(getTimerStyle()).toBe("soft");
  });

  it("uses a vocali: key so local data reset clears it", () => {
    setTimerStyle("challenge");
    expect(window.localStorage.getItem("vocali:timer-style")).toBe("challenge");
  });
});

describe("soft timer labels", () => {
  it("only nudges near the end of planning", () => {
    expect(getSoftTimerLabel("planning", 20)).toBe("No rush, think it through");
    expect(getSoftTimerLabel("planning", 5)).toBe("Almost time to speak");
  });

  it("only nudges near the end of speaking", () => {
    expect(getSoftTimerLabel("speaking", 45)).toBe("Take your time");
    expect(getSoftTimerLabel("speaking", 10)).toBe("Start wrapping up");
    expect(getSoftTimerLabel("speaking", 0)).toBe("Start wrapping up");
  });
});
