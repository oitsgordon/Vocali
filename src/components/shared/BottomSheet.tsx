"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

type BottomSheetProps = {
  /** Called once the sheet has finished sliding away. */
  onClose: () => void;
  /** Ids of the title and body, for screen readers. */
  labelledBy: string;
  describedBy?: string;
  role?: "dialog" | "alertdialog";
  /** Turn off backdrop taps, drag and Escape while something is in flight. */
  dismissible?: boolean;
  /** Children may be a function that receives an animated close. */
  children: ReactNode | ((close: () => void) => ReactNode);
};

const closeDurationMs = 220;
const dragCloseDistancePx = 90;
const dragCloseVelocity = 0.5; // px per ms

/**
 * An iOS-style bottom sheet: dimmed backdrop, grabber, slides up, and can be
 * dragged down or tapped away to dismiss.
 */
export function BottomSheet({
  onClose,
  labelledBy,
  describedBy,
  role = "dialog",
  dismissible = true,
  children,
}: BottomSheetProps) {
  const [closing, setClosing] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ y: number; time: number } | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const close = useCallback(() => {
    setClosing((alreadyClosing) => {
      if (!alreadyClosing) {
        window.setTimeout(() => onCloseRef.current(), closeDurationMs);
      }
      return true;
    });
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    if (!dismissible) return;

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [close, dismissible]);

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dismissible || closing) return;
    // Only start a drag from the grabber area so buttons and inputs work.
    if (!(event.target as HTMLElement).closest("[data-sheet-handle]")) return;
    dragStart.current = { y: event.clientY, time: event.timeStamp };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    setDragOffset(Math.max(0, event.clientY - dragStart.current.y));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    const distance = Math.max(0, event.clientY - dragStart.current.y);
    const elapsed = Math.max(1, event.timeStamp - dragStart.current.time);
    dragStart.current = null;
    setDragging(false);

    if (distance > dragCloseDistancePx || distance / elapsed > dragCloseVelocity) {
      close();
      return;
    }

    setDragOffset(0);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        aria-hidden="true"
        data-closing={closing}
        className="vocali-sheet-backdrop absolute inset-0 bg-vocali-teal-deep/40"
        onClick={dismissible ? close : undefined}
      />
      <div
        ref={sheetRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        data-closing={closing}
        data-dragging={dragging}
        className="vocali-sheet vocali-safe-dialog relative w-full max-w-[430px] rounded-t-panel bg-white px-5 pt-2 shadow-[0_-12px_40px_rgb(7_50_71/0.18)] outline-none"
        style={
          dragOffset && !closing
            ? { transform: `translateY(${dragOffset}px)` }
            : !dragging && !closing
              ? { transition: "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)" }
              : undefined
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div data-sheet-handle className="-mx-5 flex justify-center pb-3 pt-1">
          <span className="h-1.5 w-10 rounded-full bg-vocali-teal-deep/15" />
        </div>
        {typeof children === "function" ? children(close) : children}
      </div>
    </div>
  );
}
