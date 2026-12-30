"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { AuthGate } from "@/components/auth/AuthGate";
import { useAuth } from "@/lib/authStore";
import { isAccessGateEnabled, isAnonymousUser } from "@/lib/guestTrial";
import { getSubscriptionAccessState, useRevenueCat } from "@/lib/revenueCat";
import { safeInternalDestination } from "@/lib/subscriptionPresentation";

function SubscriptionGateContent({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const revenueCat = useRevenueCat();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const destination = safeInternalDestination(
    `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`,
  );
  const accessState = getSubscriptionAccessState({
    enabled: isAccessGateEnabled(),
    isAnonymous: isAnonymousUser(auth.user),
    state: revenueCat,
  });

  useEffect(() => {
    if (
      accessState === "expired_or_missing" &&
      auth.isReady &&
      auth.user &&
      !isAnonymousUser(auth.user)
    ) {
      router.replace(
        `/paywall?${new URLSearchParams({ from: "gate", redirect: destination })}`,
      );
    }
  }, [accessState, auth.isReady, auth.user, destination, router]);

  // Remember who had confirmed access while this screen is open. If a re-check
  // then fails (say, on a bad connection after a call), keep the screen so a
  // rep in progress isn't lost. An expired subscription still goes to the
  // paywall, and the server checks access again before transcribing.
  const userId = auth.user?.id ?? null;
  const [confirmedUserId, setConfirmedUserId] = useState<string | null>(null);
  const isActive = accessState === "active" || accessState === "active_until_expiry";
  if (isActive && confirmedUserId !== userId) setConfirmedUserId(userId);

  if (accessState === "disabled") return children;

  if (
    userId !== null &&
    confirmedUserId === userId &&
    (accessState === "error" || accessState === "loading")
  ) {
    return children;
  }

  if (accessState === "error" || accessState === "unavailable") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-vocali-cream px-6 text-center">
        <h1 className="text-2xl font-display text-vocali-teal-deep">
          We couldn&apos;t confirm your access
        </h1>
        <p className="mt-3 max-w-sm font-medium leading-6 text-vocali-muted">
          Check your connection and try again. Your subscription has not been changed.
        </p>
        <div className="mt-6 flex gap-5 font-semibold text-vocali-teal-ink">
          <button type="button" className="min-h-11" onClick={() => window.location.reload()}>
            Try again
          </button>
          <Link className="flex min-h-11 items-center" href="/support">Support</Link>
        </div>
      </div>
    );
  }

  if (!isActive) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center gap-3 bg-vocali-cream text-vocali-teal-ink">
        <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin" />
        <span className="font-bold">Checking your Vocali access...</span>
      </div>
    );
  }

  return children;
}

export function SubscriptionGate({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <Suspense fallback={<div role="status" className="flex min-h-dvh items-center justify-center bg-vocali-cream font-bold text-vocali-teal-ink">Checking your Vocali access...</div>}>
        <SubscriptionGateContent>{children}</SubscriptionGateContent>
      </Suspense>
    </AuthGate>
  );
}
