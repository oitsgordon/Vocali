"use client";

import { IconTile } from "@/components/shared/IconTile";
import {
  ChevronRight,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  Target,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AuthGate } from "@/components/auth/AuthGate";
import { Mascot } from "@/components/brand/Mascot";
import { BottomNav } from "@/components/layout/BottomNav";
import { ScreenFrame } from "@/components/layout/ScreenFrame";
import { BottomSheet } from "@/components/shared/BottomSheet";
import { confirmWithActionSheet } from "@/lib/nativeFeel";
import { retryAccountSync, signOut, useAuth } from "@/lib/authStore";
import { useUserPreferences } from "@/lib/useUserPreferences";
import { navForward } from "@/components/layout/PageTransition";

export default function ProfilePage() {
  const { hasLoadedPreferences, preferences } = useUserPreferences();
  const hasName = hasLoadedPreferences && preferences.displayName !== "there";
  const displayName = hasName ? preferences.displayName : "Your profile";

  return (
    <AuthGate>
      <ScreenFrame withNavPadding>
        <section className="vocali-safe-top px-5 pb-8 pt-7">
          <div className="rounded-panel bg-white p-5 text-center shadow-vocali-card">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#5adfd4] to-vocali-teal text-4xl font-display text-vocali-teal-deep">
              {hasName ? (
                Array.from(preferences.displayName)[0].toUpperCase()
              ) : (
                <UserRound aria-hidden="true" className="h-11 w-11" />
              )}
            </div>
            <h1 className="mt-5 text-4xl font-display text-vocali-teal-deep">
              {displayName}
            </h1>
          </div>

          <div className="mt-5 space-y-5">
            <GoalSummaryCard
              dailyGoal={preferences.dailyGoal}
              focusArea={preferences.focusArea}
            />
            <MotivationCard />
            <FutureSettingsCard />
          </div>
        </section>
        <BottomNav />
      </ScreenFrame>
    </AuthGate>
  );
}

function GoalSummaryCard({
  dailyGoal,
  focusArea,
}: {
  dailyGoal: string;
  focusArea: string;
}) {
  const goals = [
    `Focus: ${focusArea}`,
    `Daily goal: ${dailyGoal}`,
  ];

  return (
    <section className="rounded-panel bg-white p-5 shadow-vocali-card">
      <div className="flex items-center gap-3">
        <IconTile icon={Target} />
        <h2 className="text-xl font-display text-vocali-teal-deep">Your goal</h2>
      </div>
      <div className="mt-4 space-y-2">
        {goals.map((goal) => (
          <div
            key={goal}
            className="rounded-control bg-vocali-cream px-4 py-3 text-sm font-semibold text-vocali-teal-deep"
          >
            {goal}
          </div>
        ))}
      </div>
    </section>
  );
}

function MotivationCard() {
  return (
    <section className="rounded-panel bg-vocali-teal-deep p-5 text-white shadow-vocali-panel">
      <div className="flex items-center gap-4">
        <Mascot mood="idle" size="3.5rem" className="shrink-0" />
        <div>
          <p className="text-xl font-display leading-7">
            Confidence comes from reps. One short answer today is enough.
          </p>
        </div>
      </div>
    </section>
  );
}

function FutureSettingsCard() {
  const auth = useAuth();
  const [isConfirmingLogOut, setIsConfirmingLogOut] = useState(false);

  // The real iOS action sheet in the app, the in-app sheet everywhere else.
  async function askToLogOut() {
    const answer = await confirmWithActionSheet({
      title: "Log out of Vocali?",
      confirmLabel: "Log out",
    });

    if (answer === null) {
      setIsConfirmingLogOut(true);
    } else if (answer) {
      void signOut();
    }
  }
  const rows = [
    { label: "Settings", icon: Settings, href: "/settings" },
    { label: "Privacy", icon: ShieldCheck, href: "/privacy" },
  ];

  return (
    <section className="rounded-panel bg-white p-5 shadow-vocali-card">
      <h2 className="text-xl font-display text-vocali-teal-deep">Settings</h2>
      <p className="mt-1 text-sm font-medium leading-5 text-vocali-muted">
        {auth.user
          ? `Signed in as ${auth.user.email ?? "your account"}`
          : "Sign in to sync progress across devices."}
      </p>
      {auth.syncMessage ? (
        <div className="mt-4 rounded-control bg-vocali-orange/10 p-3">
          <p className="text-sm font-semibold leading-5 text-vocali-orange-ink">
            {auth.syncMessage}
          </p>
          {auth.user ? (
            <button
              type="button"
              onClick={() => void retryAccountSync()}
              className="min-h-11 text-sm font-semibold text-vocali-teal-ink"
            >
              Retry sync
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="mt-4 space-y-2">
        {rows.map((row) => {
          const Icon = row.icon;

          return (
            <Link
              key={row.label}
              href={row.href}
              transitionTypes={navForward}
              className="flex min-h-12 items-center justify-between rounded-control bg-vocali-cream px-4 py-3 text-vocali-muted"
            >
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5" />
                <span className="text-sm font-semibold">{row.label}</span>
              </div>
              <ChevronRight className="h-5 w-5 text-vocali-teal-ink" />
            </Link>
          );
        })}
        {auth.user && isConfirmingLogOut ? (
          <BottomSheet
            role="alertdialog"
            labelledBy="log-out-title"
            onClose={() => setIsConfirmingLogOut(false)}
          >
            {(close) => (
              <>
                <h2 id="log-out-title" className="text-2xl font-display text-vocali-teal-deep">
                  Log out of Vocali?
                </h2>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={close}
                    className="flex h-12 items-center justify-center rounded-control border-2 border-vocali-teal-ink bg-white text-base font-semibold text-vocali-teal-ink"
                  >
                    Stay
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="flex h-12 items-center justify-center rounded-control bg-vocali-orange text-base font-black text-vocali-teal-deep"
                  >
                    Log out
                  </button>
                </div>
              </>
            )}
          </BottomSheet>
        ) : null}
        {auth.user ? (
          <button
            type="button"
            onClick={() => void askToLogOut()}
            className="flex min-h-12 w-full items-center justify-between rounded-control bg-vocali-cream px-4 py-3 text-vocali-muted"
          >
            <div className="flex items-center gap-3">
              <LogOut className="h-5 w-5" />
              <span className="text-sm font-semibold">Log out</span>
            </div>
          </button>
        ) : (
          <Link
            href="/login"
            className="flex min-h-12 items-center justify-between rounded-control bg-vocali-cream px-4 py-3 text-vocali-muted"
          >
            <div className="flex items-center gap-3">
              <LogIn className="h-5 w-5" />
              <span className="text-sm font-semibold">Log in</span>
            </div>
            <ChevronRight className="h-5 w-5 text-vocali-teal-ink" />
          </Link>
        )}
      </div>
    </section>
  );
}
