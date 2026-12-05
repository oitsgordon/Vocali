// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BottomSheet } from "./BottomSheet";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderSheet(onClose = vi.fn(), dismissible = true) {
  render(
    <BottomSheet labelledBy="sheet-title" onClose={onClose} dismissible={dismissible}>
      {(close) => (
        <>
          <h2 id="sheet-title">Leave?</h2>
          <button type="button" onClick={close}>Stay</button>
        </>
      )}
    </BottomSheet>,
  );
  return onClose;
}

describe("BottomSheet", () => {
  it("is a labelled modal dialog", () => {
    renderSheet();
    const dialog = screen.getByRole("dialog", { name: "Leave?" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });

  it("slides away before calling onClose", () => {
    vi.useFakeTimers();
    const onClose = renderSheet();

    fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByRole("dialog").getAttribute("data-closing")).toBe("true");
    expect(onClose).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(300));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes on Escape only when dismissible", () => {
    vi.useFakeTimers();
    const onClose = renderSheet(vi.fn(), false);

    fireEvent.keyDown(window, { key: "Escape" });
    act(() => vi.advanceTimersByTime(300));
    expect(onClose).not.toHaveBeenCalled();
  });
});
