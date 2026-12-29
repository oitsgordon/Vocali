"use client";

import { BottomSheet } from "@/components/shared/BottomSheet";
import type { LeaveConfirmation } from "./types";

export function LeaveAttemptDialog({
  confirmation,
  onCancel,
  onConfirm,
}: {
  confirmation: LeaveConfirmation;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <BottomSheet
      labelledBy="leave-attempt-title"
      describedBy="leave-attempt-description"
      onClose={onCancel}
    >
      {(close) => (
        <>
          <p
            id="leave-attempt-title"
            className="text-2xl font-display text-vocali-teal-deep"
          >
            {confirmation.title}
          </p>
          <p
            id="leave-attempt-description"
            className="mt-2 text-base font-semibold leading-6 text-vocali-muted"
          >
            {confirmation.description}
          </p>

          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={close}
              className="flex h-14 w-full items-center justify-center rounded-control bg-vocali-orange px-5 text-base font-black text-vocali-teal-deep shadow-vocali-cta"
            >
              Stay and continue
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="flex h-14 w-full items-center justify-center rounded-control px-5 text-base font-semibold text-vocali-danger"
            >
              {confirmation.actionLabel}
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
