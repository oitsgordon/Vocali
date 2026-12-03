"use client";

import { useSearchParams } from "next/navigation";
import { GuestPracticeGate } from "@/components/auth/GuestPracticeGate";
import { SubscriptionGate } from "@/components/auth/SubscriptionGate";
import { PracticeSession } from "@/components/practice/PracticeSession";
import { ScreenFrame } from "@/components/layout/ScreenFrame";

// Reads the session settings from the URL in the browser, so the page itself
// can be prebuilt and served from the CDN instead of rendered per request.
function getPlanningSeconds(value: string | null) {
  const rawValue = value;
  const parsedValue = Number(rawValue);

  if (parsedValue === 15 || parsedValue === 30 || parsedValue === 60) {
    return parsedValue;
  }

  return 30;
}

function getSpeakingSeconds(value: string | null) {
  const rawValue = value;
  const parsedValue = Number(rawValue);

  if (parsedValue === 30 || parsedValue === 60 || parsedValue === 90) {
    return parsedValue;
  }

  return 60;
}

function getSessionSource(value: string | null) {
  const rawValue = value;

  if (rawValue === "home" || rawValue === "onboarding") {
    return rawValue;
  }

  return "practice";
}

export function PracticeSessionRoute() {
  const params = useSearchParams();
  const categorySlug = params.get("category") ?? undefined;
  const challengeId = params.get("challenge") ?? undefined;
  const planningSeconds = getPlanningSeconds(params.get("plan"));
  const speakingSeconds = getSpeakingSeconds(params.get("speak"));
  const source = getSessionSource(params.get("source"));

  const session = (
    <ScreenFrame>
      <PracticeSession
        categorySlug={categorySlug}
        challengeId={challengeId}
        isDailyChallenge={source === "home" || source === "onboarding"}
        isGuestTrial={source === "onboarding"}
        planningSeconds={planningSeconds}
        source={source}
        speakingSeconds={speakingSeconds}
      />
    </ScreenFrame>
  );

  return source === "onboarding" ? (
    <GuestPracticeGate>{session}</GuestPracticeGate>
  ) : (
    <SubscriptionGate>{session}</SubscriptionGate>
  );
}
