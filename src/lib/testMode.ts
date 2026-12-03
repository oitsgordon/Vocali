import type { User } from "@supabase/supabase-js";

/**
 * Local test mode. Lets agents and humans drive every screen without real
 * Supabase sign-in, Apple purchases, Turnstile or OpenAI calls.
 *
 * Only on when a build is made with NEXT_PUBLIC_VOCALI_TEST_MODE=true.
 * next.config.ts refuses to build with it on Vercel, and
 * /api/release-readiness reports it, so it can't reach real users.
 *
 * Pick who you are with ?as=pro|guest|signed-out|lapsed on any URL
 * (remembered in localStorage).
 */
export const TEST_MODE_ENABLED = process.env.NEXT_PUBLIC_VOCALI_TEST_MODE === "true";

export const TEST_PERSONAS = ["pro", "guest", "signed-out", "lapsed"] as const;
export type TestPersona = (typeof TEST_PERSONAS)[number];

const personaKey = "vocali:test-persona";

export const TEST_TRANSCRIPT =
  "So, um, I really enjoy talking about cooking. Like, I think cooking is a way to slow down after a busy day. For example, last weekend I made dumplings from scratch with my family and it took hours, but it was honestly the best part of my week.";

function isPersona(value: unknown): value is TestPersona {
  return TEST_PERSONAS.includes(value as TestPersona);
}

export function getTestPersona(): TestPersona {
  if (typeof window === "undefined") return "pro";

  try {
    const fromUrl = new URLSearchParams(window.location.search).get("as");

    if (isPersona(fromUrl)) {
      window.localStorage.setItem(personaKey, fromUrl);
      return fromUrl;
    }

    const stored = window.localStorage.getItem(personaKey);
    return isPersona(stored) ? stored : "pro";
  } catch {
    return "pro";
  }
}

export function setTestPersona(persona: TestPersona) {
  try {
    window.localStorage.setItem(personaKey, persona);
  } catch {
    // Ignore. Test mode only.
  }
}

export function createTestUser(persona: TestPersona): User | null {
  if (persona === "signed-out") return null;

  const isGuest = persona === "guest";
  const now = new Date(0).toISOString();

  return {
    id: isGuest ? "test-guest-user" : `test-${persona}-user`,
    aud: "authenticated",
    role: "authenticated",
    email: isGuest ? undefined : `${persona}@vocali.test`,
    is_anonymous: isGuest,
    app_metadata: {},
    user_metadata: { display_name: "Tester" },
    created_at: now,
  } as User;
}

export function waitForTestDelay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
