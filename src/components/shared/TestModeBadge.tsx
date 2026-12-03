"use client";

import { useSyncExternalStore } from "react";
import {
  getTestPersona,
  setTestPersona,
  TEST_MODE_ENABLED,
  TEST_PERSONAS,
} from "@/lib/testMode";

const noopSubscribe = () => () => {};

/** Small corner badge so a test build is never mistaken for the real app. Tap to switch persona. */
export function TestModeBadge() {
  const persona = useSyncExternalStore(noopSubscribe, getTestPersona, () => null);

  if (!TEST_MODE_ENABLED || !persona) return null;

  function cyclePersona() {
    const next = TEST_PERSONAS[(TEST_PERSONAS.indexOf(persona!) + 1) % TEST_PERSONAS.length];
    setTestPersona(next);
    window.location.reload();
  }

  return (
    <button
      type="button"
      onClick={cyclePersona}
      data-testid="test-mode-badge"
      className="fixed bottom-2 left-2 z-[100] rounded-full bg-[#7c3aed] px-3 py-1 text-[11px] font-black text-white opacity-80"
    >
      TEST MODE · {persona}
    </button>
  );
}
