"use client";

import { ArrowLeft } from "lucide-react";
import { VocaliLogo } from "@/components/brand/VocaliLogo";
import { BackButton, backButtonClassName } from "@/components/layout/BackButton";

export function PracticeHeader({
  backHref = "/practice",
  backLabel = "Back to practice",
  confirmsLeave = false,
  isBackDisabled = false,
  onBackRequest,
}: {
  backHref?: string;
  backLabel?: string;
  /** Set when the button asks "leave?" first, so the swipe resists. */
  confirmsLeave?: boolean;
  isBackDisabled?: boolean;
  onBackRequest?: () => void;
}) {
  return (
    <header className="flex items-center justify-between">
      {isBackDisabled ? (
        <button
          type="button"
          disabled
          className={`${backButtonClassName} opacity-55`}
          aria-label={backLabel}
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={3} />
        </button>
      ) : onBackRequest ? (
        <button
          type="button"
          onClick={onBackRequest}
          data-swipe-back
          data-swipe-back-href={backHref}
          data-swipe-back-confirm={confirmsLeave || undefined}
          className={backButtonClassName}
          aria-label={backLabel}
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={3} />
        </button>
      ) : (
        <BackButton href={backHref} label={backLabel} />
      )}
      <VocaliLogo size="xs" variant="mark" />
      <div className="h-11 w-11" />
    </header>
  );
}
