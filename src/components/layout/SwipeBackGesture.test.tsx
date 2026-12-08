// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { setSwipeBackEnabled } from "@/lib/nativeFeel";
import {
  SwipeBackGesture,
  findBackControl,
  shouldCompleteSwipe,
} from "./SwipeBackGesture";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  setSwipeBackEnabled(true);
});

function touch(type: string, x: number, y = 300, timeStamp = 0) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const point = { clientX: x, clientY: y };
  Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [point] });
  Object.defineProperty(event, "timeStamp", { value: timeStamp });
  document.dispatchEvent(event);
}

function renderScreen(onBack = vi.fn()) {
  const { container } = render(
    <>
      <SwipeBackGesture />
      <div data-swipe-surface>
        <button type="button" data-swipe-back onClick={onBack}>Back</button>
      </div>
    </>,
  );
  // jsdom has no layout, so treat the button as visible.
  const button = container.querySelector("button")!;
  button.getClientRects = () => [{}] as unknown as DOMRectList;
  return onBack;
}

describe("shouldCompleteSwipe", () => {
  it("commits past a third of the screen or on a quick flick", () => {
    expect(shouldCompleteSwipe({ dx: 140, elapsedMs: 600, width: 390 })).toBe(true);
    expect(shouldCompleteSwipe({ dx: 60, elapsedMs: 80, width: 390 })).toBe(true);
    expect(shouldCompleteSwipe({ dx: 60, elapsedMs: 600, width: 390 })).toBe(false);
    expect(shouldCompleteSwipe({ dx: -50, elapsedMs: 50, width: 390 })).toBe(false);
  });
});

describe("findBackControl", () => {
  it("skips disabled back buttons", () => {
    document.body.innerHTML = '<button data-swipe-back disabled>Back</button>';
    expect(findBackControl()).toBeNull();
  });
});

describe("SwipeBackGesture", () => {
  it("presses the screen's back button after a swipe from the left edge", () => {
    const onBack = renderScreen();
    touch("touchstart", 10, 300, 0);
    touch("touchmove", 60, 302, 50);
    touch("touchmove", 200, 305, 150);
    touch("touchend", 200, 305, 200);
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("ignores swipes that start away from the edge, scrolls, and short drags", () => {
    const onBack = renderScreen();
    touch("touchstart", 120, 300, 0);
    touch("touchmove", 320, 300, 100);
    touch("touchend", 320, 300, 150);

    touch("touchstart", 10, 300, 0);
    touch("touchmove", 14, 380, 50);
    touch("touchend", 200, 380, 100);

    touch("touchstart", 10, 300, 0);
    touch("touchmove", 40, 300, 400);
    touch("touchend", 40, 300, 800);
    expect(onBack).not.toHaveBeenCalled();
  });

  it("does nothing while a rep is recording", () => {
    const onBack = renderScreen();
    setSwipeBackEnabled(false);
    touch("touchstart", 10, 300, 0);
    touch("touchmove", 200, 300, 100);
    touch("touchend", 200, 300, 150);
    expect(onBack).not.toHaveBeenCalled();
  });
});
