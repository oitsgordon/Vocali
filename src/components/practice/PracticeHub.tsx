"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Lightbulb,
  MessageCircle,
  Smile,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  getCategorySlugForFocus,
  practiceCategories,
  type PracticeCategorySlug,
} from "@/data/mockChallenges";
import { useUserPreferences } from "@/lib/useUserPreferences";
import { navForward } from "@/components/layout/PageTransition";
import { haptic } from "@/lib/nativeFeel";

const planningTimes = [15, 30, 60] as const;
const speakingTimes = [30, 60, 90] as const;
const practicePreferencesKey = "vocali:practice-preferences";

// Each topic keeps its own colour, so it is easy to find again.
const topicStyles = {
  "talk-about-yourself": {
    icon: Smile,
    name: "Talk about yourself",
    row: "bg-[#fff0e4]",
    tile: "bg-[#ffe0c7] text-[#a84300]",
    tick: "bg-[#a84300]",
  },
  "think-on-the-spot": {
    icon: Zap,
    name: "Think on the spot",
    row: "bg-[#fff6d9]",
    tile: "bg-[#ffe9a8] text-[#7a5200]",
    tick: "bg-[#7a5200]",
  },
  "explain-an-idea": {
    icon: Lightbulb,
    name: "Explain an idea",
    row: "bg-[#e4f7f5]",
    tile: "bg-[#c9f0ec] text-[#00635f]",
    tick: "bg-[#00635f]",
  },
  "social-situations": {
    icon: MessageCircle,
    name: "Social situations",
    row: "bg-[#ebf2ff]",
    tile: "bg-[#d5e4ff] text-[#1f4a9c]",
    tick: "bg-[#1f4a9c]",
  },
  "interview-practice": {
    icon: BriefcaseBusiness,
    name: "Interview practice",
    row: "bg-[#f5edfd]",
    tile: "bg-[#ebdcfb] text-[#6a35a0]",
    tick: "bg-[#6a35a0]",
  },
} satisfies Record<
  PracticeCategorySlug,
  { icon: LucideIcon; name: string; row: string; tile: string; tick: string }
>;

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
    <div className="vocali-safe-top px-5 pb-6 pt-7">
      <header>
        <h1 className="text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          Practice
        </h1>
        <p className="mt-1.5 text-base font-medium text-vocali-muted">
          Pick a topic. You&apos;ll get one prompt.
        </p>
      </header>

      <div
        role="group"
        aria-label="Topic"
        className="vocali-topic-list mt-4 rounded-card bg-white p-1.5 shadow-vocali-card"
      >
        {practiceCategories.map((item) => {
          const { icon: Icon, name, row, tile, tick } = topicStyles[item.slug];
          const isSelected = selectedSlug === item.slug;

          return (
            <button
              key={item.slug}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                haptic("select");
                setSelectedSlug(item.slug);
              }}
              className={`vocali-topic flex w-full items-center gap-3.5 rounded-control pl-2 pr-3 text-left ${
                isSelected ? row : ""
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-tile ${tile}`}
              >
                <Icon aria-hidden="true" className="h-[1.375rem] w-[1.375rem]" />
              </span>
              <span className="min-w-0 flex-1 text-[1.0625rem] font-bold leading-5 text-vocali-teal-deep">
                {name}
              </span>
              {isSelected ? (
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${tick}`}
                >
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <section className="mt-3 space-y-2 rounded-card bg-white py-3 pl-4 pr-3 shadow-vocali-card">
        <TimeRow
          label="Plan"
          options={planningTimes}
          selectedValue={selectedPlanningTime}
          onSelect={selectPlanningTime}
        />
        <TimeRow
          label="Speak"
          options={speakingTimes}
          selectedValue={selectedSpeakingTime}
          onSelect={selectSpeakingTime}
        />
      </section>

      <button
        type="button"
        disabled={!selectedSlug}
        onClick={startPractice}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-control bg-vocali-orange px-5 text-lg font-black text-vocali-teal-deep shadow-vocali-cta disabled:opacity-55"
      >
        {selectedSlug ? "Start" : "Pick a topic"}
        <ArrowRight aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}

function TimeRow<T extends number>({
  label,
  onSelect,
  options,
  selectedValue,
}: {
  label: string;
  onSelect: (value: T) => void;
  options: readonly T[];
  selectedValue: T;
}) {
  return (
    <div
      role="group"
      aria-label={`${label} time`}
      className="flex items-center justify-between gap-4"
    >
      <span className="text-base font-semibold text-vocali-teal-deep">{label}</span>
      <div className="grid w-60 grid-cols-3 rounded-control bg-vocali-cream">
        {options.map((time) => {
          const isSelected = selectedValue === time;

          return (
            // The button fills the 44px row; only the chip inside is smaller.
            <button
              key={time}
              type="button"
              aria-label={`${time} seconds`}
              aria-pressed={isSelected}
              onClick={() => {
                haptic("select");
                onSelect(time);
              }}
              className="h-11 p-1 text-sm font-bold"
            >
              <span
                className={`flex h-full items-center justify-center rounded-tile transition-colors ${
                  isSelected
                    ? "bg-white text-vocali-teal-deep shadow-[0_2px_8px_rgb(7_50_71/0.12)]"
                    : "text-vocali-muted"
                }`}
              >
                {time}s
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
