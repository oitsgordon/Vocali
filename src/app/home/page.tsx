"use client";

import {
  DailyChallengeHero,
  RecentFeedbackCard,
  StreakCard,
} from "@/components/dashboard/DashboardCards";
import { SubscriptionGate } from "@/components/auth/SubscriptionGate";
import { MascotSays } from "@/components/brand/MascotSays";
import { BottomNav } from "@/components/layout/BottomNav";
import { ScreenFrame } from "@/components/layout/ScreenFrame";
import { getTodayDailyAttempt } from "@/lib/dailyChallenge";
import { useLocalAttempts } from "@/lib/useLocalAttempts";
import { useUserPreferences } from "@/lib/useUserPreferences";

export default function HomeDashboard() {
  const { hasLoadedPreferences, preferences } = useUserPreferences();
  const { attempts, hasLoadedAttempts } = useLocalAttempts();
  const name =
    hasLoadedPreferences && preferences.displayName !== "there"
      ? preferences.displayName
      : null;
  const doneToday = hasLoadedAttempts && Boolean(getTodayDailyAttempt(attempts));
  const greeting = doneToday
    ? "Nice work today. See you tomorrow!"
    : name
      ? `Hi ${name}! Ready for one prompt?`
      : "Hi! Ready for one prompt?";

  return (
    <SubscriptionGate>
      <ScreenFrame withNavPadding>
        <section className="vocali-safe-top px-5 pb-8 pt-7">
          <MascotSays mood={doneToday ? "celebrating" : "idle"}>{greeting}</MascotSays>

          <div className="mt-5 space-y-4">
            <DailyChallengeHero />
            <StreakCard />
            {hasLoadedAttempts && attempts.length > 0 ? <RecentFeedbackCard /> : null}
          </div>
        </section>
        <BottomNav />
      </ScreenFrame>
    </SubscriptionGate>
  );
}
