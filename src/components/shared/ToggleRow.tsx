"use client";

import { haptic } from "@/lib/nativeFeel";

/** A setting with an on/off switch. The whole row is the tap target. */
export function ToggleRow({
  description,
  isOn,
  label,
  onChange,
}: {
  description?: string;
  isOn: boolean;
  label: string;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => {
        // Change first, so turning haptics on is the first thing you feel.
        onChange(!isOn);
        haptic("select");
      }}
      className="flex min-h-11 w-full items-center gap-4 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-vocali-teal-deep">
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block text-sm font-medium leading-5 text-vocali-muted">
            {description}
          </span>
        ) : null}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
          isOn ? "bg-vocali-teal-ink" : "bg-vocali-border"
        }`}
      >
        <span
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgb(7_50_71/0.2)] transition-[left] ${
            isOn ? "left-7" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}
