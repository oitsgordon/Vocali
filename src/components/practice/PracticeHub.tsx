"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Clock3,
  MessageCircle,
  Mic,
  Shuffle,
  Sparkles,
  UserRound,
  Zap,
} from "lucide-react";
import {
  getCategoryBySlug,
  getCategorySlugForFocus,
  practiceCategories,
  type PracticeCategorySlug,
} from "@/data/mockChallenges";
import { useUserPreferences } from "@/lib/useUserPreferences";
import { setTimerStyle, useTimerStyle } from "@/lib/timerStyle";
import { navForward } from "@/components/layout/PageTransition";
import { haptic } from "@/lib/nativeFeel";

const planningTimes = [15, 30, 60] as const;
const speakingTimes = [30, 60, 90] as const;
const practicePreferencesKey = "vocali:practice-preferences";

const categoryIcons = {
  "talk-about-yourself": UserRound,
  "think-on-the-spot": Zap,
  "explain-an-idea": Sparkles,
  "social-situations": MessageCircle,
  "interview-practice": Mic,
};

type PracticeHubProps = {
  initialCategory?: PracticeCategorySlug;
  initialPlanningTime?: number;
  initialSpeakingTime?: number;
};

type PlanningTime = (typeof planningTimes)[number];
type SpeakingTime = (typeof speakingTimes)[number];

function getPlanningTime(value: number | undefined): PlanningTime {
  if (value === 15 || value === 30 || value === 60) {
    return value;
  }

  return 30;
}

function getSpeakingTime(value: number | undefined): SpeakingTime {
  if (value === 30 || value === 60 || value === 90) {
    return value;
  }

  return 60;
}

function getSavedPracticePreferences({
  initialPlanningTime,
  initialSpeakingTime,
}: {
  initialPlanningTime: number | undefined;
  initialSpeakingTime: number | undefined;
}) {
  const fallbackPreferences = {
    planningTime: getPlanningTime(initialPlanningTime),
    speakingTime: getSpeakingTime(initialSpeakingTime),
  };

  if (typeof window === "undefined") {
    return fallbackPreferences;
  }

  try {
    const rawPreferences = window.localStorage.getItem(practicePreferencesKey);

    if (!rawPreferences) {
      return fallbackPreferences;
    }

    const parsedPreferences: unknown = JSON.parse(rawPreferences);

    if (typeof parsedPreferences === "object" && parsedPreferences !== null) {
      const preferences = parsedPreferences as Record<string, unknown>;

      return {
        planningTime:
          preferences.planningTime === undefined
            ? fallbackPreferences.planningTime
            : getPlanningTime(Number(preferences.planningTime)),
        speakingTime:
          preferences.speakingTime === undefined
            ? fallbackPreferences.speakingTime
            : getSpeakingTime(Number(preferences.speakingTime)),
      };
    }
  } catch {
    return fallbackPreferences;
  }

  return fallbackPreferences;
}

function savePracticePreferences({
  planningTime,
  speakingTime,
}: {
  planningTime: PlanningTime;
  speakingTime: SpeakingTime;
}) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      practicePreferencesKey,
      JSON.stringify({ planningTime, speakingTime }),
    );
  } catch {
    // Preference saving is non-critical for the practice flow.
  }
}

export function PracticeHub({
  initialCategory,
  initialPlanningTime,
  initialSpeakingTime,
}: PracticeHubProps) {
  const router = useRouter();
  const { hasLoadedPreferences, preferences } = useUserPreferences();
  const [chosenSlug, setSelectedSlug] = useState<PracticeCategorySlug | null>(
    initialCategory ?? null,
  );
  // Until someone picks a category, start from the focus they chose during
  // onboarding so Start is ready with one tap.
  const selectedSlug =
    chosenSlug ??
    (hasLoadedPreferences
      ? getCategorySlugForFocus(preferences.focusArea)
      : null);
  const [selectedPlanningTime, setSelectedPlanningTime] = useState(
    () =>
      getSavedPracticePreferences({
        initialPlanningTime,
        initialSpeakingTime,
      }).planningTime,
  );
  const [selectedSpeakingTime, setSelectedSpeakingTime] = useState(() =>
    getSavedPracticePreferences({
      initialPlanningTime,
      initialSpeakingTime,
    }).speakingTime,
  );
  const category = useMemo(
    () => (selectedSlug ? getCategoryBySlug(selectedSlug) : null),
    [selectedSlug],
  );
  const sessionUrl = useMemo(() => {
    if (!selectedSlug) {
      return null;
    }

    const params = new URLSearchParams({
      category: selectedSlug,
      plan: String(selectedPlanningTime),
      speak: String(selectedSpeakingTime),
      source: "practice",
    });

    return `/practice/session?${params.toString()}`;
  }, [selectedPlanningTime, selectedSlug, selectedSpeakingTime]);

  // Load the session screen ahead of time so Start practice opens it at once.
  useEffect(() => {
    if (sessionUrl) router.prefetch(sessionUrl);
  }, [router, sessionUrl]);

  function selectPlanningTime(time: PlanningTime) {
    setSelectedPlanningTime(time);
    savePracticePreferences({
      planningTime: time,
      speakingTime: selectedSpeakingTime,
    });
  }

  function selectSpeakingTime(time: SpeakingTime) {
    setSelectedSpeakingTime(time);
    savePracticePreferences({
      planningTime: selectedPlanningTime,
      speakingTime: time,
    });
  }

  function startPractice() {
    if (!sessionUrl) {
      return;
    }

    router.push(sessionUrl, { transitionTypes: navForward });
  }

  return (
    <div className="vocali-safe-top px-5 pb-8 pt-7">
      <header>
        <p className="eyebrow text-vocali-teal">Practice</p>
        <h1 className="mt-2 text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          Choose your practice
        </h1>
      </header>

      <div className="mt-6 space-y-3">
        {practiceCategories.map((item) => {
          const Icon = categoryIcons[item.slug];
          const isSelected = selectedSlug === item.slug;

          return (
            <button
              key={item.slug}
              aria-pressed={isSelected}
              className={`flex w-full items-center gap-4 rounded-card p-4 text-left shadow-vocali-card transition ${
                isSelected
                  ? "bg-vocali-teal-deep text-white shadow-vocali-panel"
                  : "bg-white text-vocali-teal-deep"
              }`}
              onClick={() => {
                haptic("select");
                setSelectedSlug(item.slug);
              }}
              type="button"
            >
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-control ${
                  isSelected
                    ? "bg-white/12 text-vocali-orange"
                    : "bg-vocali-teal/12 text-vocali-teal"
                }`}
              >
                <Icon className="h-7 w-7" strokeWidth={3} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-5">
                  {item.label}
                </span>
                <span
                  className={`mt-1 block text-sm font-bold leading-5 ${
                    isSelected ? "text-white/72" : "text-vocali-muted"
                  }`}
                >
                  {item.copy}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <section className="mt-5 space-y-4 rounded-panel bg-white p-5 shadow-vocali-card">
        <TimeSegmentedControl
          label="Planning time"
          options={planningTimes}
          selectedValue={selectedPlanningTime}
          onSelect={selectPlanningTime}
        />
        <div className="h-px bg-vocali-border/55" />
        <TimeSegmentedControl
          label="Speaking time"
          options={speakingTimes}
          selectedValue={selectedSpeakingTime}
          onSelect={selectSpeakingTime}
          variant="orange"
        />
        <div className="h-px bg-vocali-border/55" />
        <ChallengeModeToggle />
      </section>

      <section className="mt-5 rounded-panel bg-vocali-teal-deep p-5 text-white shadow-vocali-panel">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-control bg-white/12 text-vocali-orange">
            <Shuffle className="h-8 w-8" strokeWidth={3} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#8be4dd]">
              Session preview
            </p>
            <h2 className="mt-1 text-2xl font-display leading-7">
              {category?.label ?? "Choose a prompt type"}
            </h2>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1.5 text-xs font-semibold text-[#8be4dd]">
            <Clock3 className="h-3.5 w-3.5" />
            {selectedPlanningTime} sec planning
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-vocali-orange/20 px-3 py-1.5 text-xs font-semibold text-[#ffd0ad]">
            <Mic className="h-3.5 w-3.5" />
            {selectedSpeakingTime} sec speaking
          </span>
        </div>

        <button
          className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-control bg-vocali-orange px-5 text-lg font-black text-white shadow-vocali-cta transition disabled:cursor-not-allowed disabled:opacity-55"
          disabled={!category}
          onClick={startPractice}
          type="button"
        >
          {category ? "Start practice" : "Choose a category"}
          <ArrowRight className="h-6 w-6" strokeWidth={3} />
        </button>
      </section>
    </div>
  );
}

function TimeSegmentedControl<T extends number>({
  label,
  onSelect,
  options,
  selectedValue,
  variant = "teal",
}: {
  label: string;
  onSelect: (value: T) => void;
  options: readonly T[];
  selectedValue: T;
  variant?: "orange" | "teal";
}) {
  return (
    <div>
      <h2 className="text-base font-display text-vocali-teal-deep">{label}</h2>
      <div className="mt-3 grid grid-cols-3 gap-2 rounded-control bg-vocali-cream p-1.5">
        {options.map((time) => {
          const isSelected = selectedValue === time;

          return (
            <button
              key={time}
              aria-pressed={isSelected}
              className={`flex h-11 items-center justify-center rounded-control text-sm font-bold transition ${
                isSelected
                  ? variant === "orange"
                    ? "bg-vocali-orange text-white shadow-[0_10px_20px_rgb(255_122_26/0.2)]"
                    : "bg-vocali-teal text-white shadow-[0_10px_20px_rgb(0_167_165/0.16)]"
                  : "text-vocali-muted"
              }`}
              onClick={() => {
                haptic("select");
                onSelect(time);
              }}
              type="button"
            >
              {time} sec
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ChallengeModeToggle() {
  const timerStyle = useTimerStyle();
  const isChallenge = timerStyle === "challenge";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isChallenge}
      onClick={() => {
        haptic("select");
        setTimerStyle(isChallenge ? "soft" : "challenge");
      }}
      className="flex min-h-11 w-full items-center gap-4 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-vocali-teal-deep">
          Challenge mode
        </span>
        <span className="mt-0.5 block text-sm font-bold leading-5 text-vocali-muted">
          {isChallenge
            ? "Big countdown numbers while you plan and speak."
            : "Off: a calm ring, no ticking numbers."}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
          isChallenge ? "bg-vocali-orange" : "bg-vocali-border"
        }`}
      >
        <span
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgb(7_50_71/0.2)] transition-[left] ${
            isChallenge ? "left-7" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}
