// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { setSwipeBackEnabled } from "@/lib/nativeFeel";
import {
  SwipeBackGesture,
  describeSwipeState,
  findBackControl,
  runNativeBack,
  shouldCompleteSwipe,
} from "./SwipeBackGesture";

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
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

/** Put controls on the page and treat every element as visible (jsdom has no layout). */
function showPage(html: string) {
  document.body.innerHTML = html;
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
}

describe("describeSwipeState", () => {
  it("reports the screen and where its back link goes", () => {
    window.history.replaceState(null, "", "/settings");
    showPage('<a href="/profile" data-swipe-back>Back</a>');
    expect(describeSwipeState()).toEqual({ enabled: true, path: "/settings", backPath: "/profile" });
  });

  it("reads a back button's destination and turns off while recording or a sheet is open", () => {
    window.history.replaceState(null, "", "/practice/session");
    showPage('<button data-swipe-back data-swipe-back-href="/practice?tab=quick">Back</button>');
    expect(describeSwipeState()).toEqual({ enabled: true, path: "/practice/session", backPath: "/practice" });

    setSwipeBackEnabled(false);
    expect(describeSwipeState().enabled).toBe(false);
    setSwipeBackEnabled(true);

    document.body.insertAdjacentHTML("beforeend", '<div aria-modal="true"></div>');
    expect(describeSwipeState().enabled).toBe(false);
  });

  it("tells the app when the screen asks before leaving", () => {
    showPage('<button data-swipe-back data-swipe-back-href="/practice" data-swipe-back-confirm="true">Back</button>');
    expect(describeSwipeState()).toMatchObject({ enabled: true, confirms: true });
  });

  it("is off on tab screens with no back button", () => {
    showPage("<nav>Tabs</nav>");
    expect(describeSwipeState()).toEqual({ enabled: false, path: "/" });
  });
});

describe("runNativeBack", () => {
  it("presses the back button and waits for the previous screen", async () => {
    window.history.replaceState(null, "", "/progress/attempt/1");
    showPage('<button data-swipe-back data-swipe-back-href="/progress">Back</button>');
    document.querySelector("button")!.addEventListener("click", () => {
      window.setTimeout(() => window.history.pushState(null, "", "/progress"), 30);
    });

    const result = runNativeBack();
    expect(document.documentElement.dataset.nativeSwipe).toBe("true");
    expect(await result).toBe("done");
    expect(window.location.pathname).toBe("/progress");
  });

  it("stays when the screen asks before leaving", async () => {
    showPage('<button data-swipe-back data-swipe-back-href="/practice">Back</button>');
    document.querySelector("button")!.addEventListener("click", () => {
      document.body.insertAdjacentHTML("beforeend", '<div aria-modal="true">Leave this rep?</div>');
    });
    expect(await runNativeBack()).toBe("stayed");
  });

  it("finishes right away for a step back on the same screen", async () => {
    const onBack = vi.fn();
    showPage("<button data-swipe-back>Back</button>");
    document.querySelector("button")!.addEventListener("click", onBack);
    expect(await runNativeBack()).toBe("done");
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("stays when there is nothing to go back to", async () => {
    showPage("<nav>Tabs</nav>");
    expect(await runNativeBack()).toBe("stayed");
  });
});
