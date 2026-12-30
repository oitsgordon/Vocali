"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Celebration } from "@/components/brand/Celebration";
import { Check, ChevronDown, Send } from "lucide-react";
import { markBackTo } from "@/lib/scrollMemory";
import type { RefObject } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { isShortAnswer, getFeedbackInsights } from "@/lib/feedbackInsights";
import { persistPracticeAttempt } from "@/lib/practiceAttempt";
import { getFillerBreakdownText, getRepetitionBreakdownText } from "@/lib/speakingBreakdownText";
import { queueStreakCelebration } from "@/lib/streakCelebration";
import { closeGuestTrialSession } from "@/lib/authStore";
import { navBack, navForward } from "@/components/layout/PageTransition";
import { haptic, maybeRequestReview } from "@/lib/nativeFeel";
import { getAttempts } from "@/lib/attemptStorage";
import { PracticeHeader } from "./PracticeHeader";
import type { SavedPracticeAttempt } from "@/lib/practiceAttempt";
import type { Challenge, SpeakingMetrics, TranscriptStatus } from "@/lib/types";

export function TranscribingView({
  backHref,
  backLabel,
  isBackDisabled = false,
}: {
  backHref: string;
  backLabel: string;
  isBackDisabled?: boolean;
}) {
  return (
    <section className="vocali-safe-top vocali-safe-top-tight vocali-safe-bottom flex min-h-dvh flex-col px-5 pb-7 pt-6 sm:min-h-[860px]">
      <PracticeHeader
        backHref={backHref}
        backLabel={backLabel}
        isBackDisabled={isBackDisabled}
      />

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Mascot mood="thinking" size="11rem" />

        <p className="mt-6 text-sm font-bold uppercase tracking-[0.1em] text-vocali-teal-ink">
          Preparing transcript
        </p>
        <h1 className="mt-2 text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          Listening back to your answer...
        </h1>
        <p className="mt-4 max-w-xs text-base font-medium leading-6 text-vocali-muted">
          Your audio is sent for transcription only. This usually takes a few
          seconds.
        </p>
      </div>
    </section>
  );
}

type FeedbackViewProps = {
  actualDurationSeconds?: number;
  audioBlob: Blob | null;
  backHref: string;
  backLabel: string;
  challenge: Challenge;
  isDailyChallenge: boolean;
  isGuestTrial: boolean;
  /** Send the same recording again after feedback failed. */
  onResend: () => void;
  onSaved: (saved: SavedPracticeAttempt) => void;
  onTryAgain: () => void;
  savedAttemptRef: RefObject<SavedPracticeAttempt | null>;
  speakingSeconds: number;
  speakingMetrics?: SpeakingMetrics;
  transcript?: string;
  transcriptStatus: TranscriptStatus;
  transcriptionError: string | null;
};

export function FeedbackView({
  actualDurationSeconds,
  audioBlob,
  backHref,
  backLabel,
  challenge,
  isDailyChallenge,
  isGuestTrial,
  onResend,
  onSaved,
  onTryAgain,
  savedAttemptRef: previouslySavedRef,
  speakingSeconds,
  speakingMetrics,
  transcript,
  transcriptStatus,
  transcriptionError,
}: FeedbackViewProps) {
  const router = useRouter();
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const savedAttemptRef = useRef<Promise<SavedPracticeAttempt> | null>(null);
  const measuredInsights = speakingMetrics
    ? getFeedbackInsights(speakingMetrics)
    : null;
  const canResend = !speakingMetrics && audioBlob !== null && !isGuestTrial;
  // Save the attempt as soon as feedback is shown, so leaving with the back
  // button, Try again, or closing the app never loses a finished rep.
  useEffect(() => {
    if (savedAttemptRef.current) {
      return;
    }

    savedAttemptRef.current = persistPracticeAttempt({
      actualDurationSeconds,
      audioBlob,
      challenge,
      existing: previouslySavedRef.current,
      isDailyChallenge,
      isGuestTrial,
      measuredInsights,
      speakingMetrics,
      speakingSeconds,
      transcript,
      transcriptStatus,
    });
    void savedAttemptRef.current.then((saved) => {
      onSaved(saved);
      setIsSaved(true);
      haptic(speakingMetrics ? "success" : "warning");
      if (speakingMetrics && !isGuestTrial) {
        maybeRequestReview(
          getAttempts().filter((attempt) => attempt.speakingMetrics).length,
        );
      }
    });
    // The attempt is saved exactly once, with the values shown on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function leaveFeedback(destination: string) {
    if (isFinishing) {
      return;
    }

    setIsFinishing(true);
    const savedAttempt = savedAttemptRef.current
      ? await savedAttemptRef.current
      : null;

    if (isGuestTrial) {
      await closeGuestTrialSession();
      router.replace(
        "/login?mode=signup&redirect=%2Fpaywall%3Ffrom%3Donboarding%26redirect%3D%252Fhome",
      );
      return;
    }

    if (savedAttempt?.isFirstAttemptToday) {
      queueStreakCelebration({
        attemptId: savedAttempt.attemptId,
        dateKey: savedAttempt.dateKey,
      });
      router.push("/streak", { transitionTypes: navForward });
      return;
    }

    markBackTo(destination);
    router.push(destination, { scroll: false, transitionTypes: navBack });
  }

  return (
    <section className="vocali-safe-top vocali-safe-top-tight vocali-safe-bottom flex min-h-dvh flex-col px-5 pb-7 pt-6 sm:min-h-[860px]">
      <PracticeHeader
        backHref={backHref}
        backLabel={backLabel}
        onBackRequest={() => void leaveFeedback(backHref)}
      />

      {speakingMetrics && measuredInsights ? (
        <>
          <h1 className="relative mt-5 w-fit text-4xl font-display text-vocali-teal-deep">
            <Celebration />
            Nice one
          </h1>

          <div className="mt-4 rounded-card bg-[#c9f0ec] p-5 text-vocali-teal-deep">
            <p className="flex items-center gap-1.5 text-sm font-bold text-[#00635f]">
              <Check aria-hidden="true" className="h-4 w-4" />
              What worked
            </p>
            <p className="mt-1.5 text-2xl font-display leading-[1.2]">
              {measuredInsights.strength}
            </p>
          </div>

          <div className="mt-3 rounded-card bg-vocali-teal-deep p-5 text-white">
            <p className="text-sm font-bold text-[#8be4dd]">For next time</p>
            <p className="mt-1.5 text-2xl font-display leading-[1.2]">
              {measuredInsights.nextAction}
            </p>
          </div>

          <Numbers metrics={speakingMetrics} />
          {transcript ? (
            <TranscriptToggle metrics={speakingMetrics} transcript={transcript} />
          ) : null}
        </>
      ) : (
        <div className="mt-8 rounded-panel bg-white p-5 shadow-vocali-card">
          <div className="flex items-center gap-4">
            <Mascot mood="idle" size="5.5rem" className="shrink-0" />
            <h1 className="text-3xl font-display leading-tight text-vocali-teal-deep">
              Your rep is safe
            </h1>
          </div>
          <p className="mt-4 text-base font-medium leading-6 text-vocali-muted">
            We couldn&apos;t get your transcript. The rep still counts
            {canResend ? ", and you can send the same recording again." : "."}
          </p>
          {transcriptionError ? (
            <p className="mt-3 text-sm font-semibold leading-5 text-vocali-orange-ink">
              {transcriptionError}
            </p>
          ) : null}
          {canResend ? (
            <button
              type="button"
              onClick={onResend}
              disabled={!isSaved}
              className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-control bg-vocali-orange px-5 text-base font-black text-vocali-teal-deep shadow-vocali-cta disabled:opacity-55"
            >
              <Send aria-hidden="true" className="h-5 w-5" />
              Get my feedback
            </button>
          ) : null}
        </div>
      )}

      {!isGuestTrial ? (
        <p role="status" className="sr-only">
          {isSaved ? "Saved to your progress" : "Saving to your progress..."}
        </p>
      ) : null}

      <div className="mt-auto pt-5">
        <button
          type="button"
          onClick={() => void leaveFeedback("/home")}
          disabled={isFinishing}
          className={
            canResend
              ? "flex h-14 w-full items-center justify-center rounded-control border-2 border-vocali-teal-ink bg-white text-lg font-bold text-vocali-teal-ink"
              : "flex h-14 w-full items-center justify-center rounded-control bg-vocali-orange text-lg font-black text-vocali-teal-deep shadow-vocali-cta"
          }
        >
          {isFinishing ? "One moment..." : isGuestTrial ? "Continue" : "Finish"}
        </button>
        {!isGuestTrial ? (
          <button
            type="button"
            onClick={onTryAgain}
            className="mx-auto mt-1 flex min-h-11 items-center px-4 text-base font-bold text-vocali-teal-ink"
          >
            {canResend ? "Record again" : "Try again"}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function Numbers({ metrics }: { metrics: SpeakingMetrics }) {
  const items = [
    { value: metrics.wordCount, label: metrics.wordCount === 1 ? "word" : "words" },
    { value: isShortAnswer(metrics) ? "–" : metrics.wordsPerMinute, label: "a minute" },
    {
      value: metrics.fillerWordCount,
      label: metrics.fillerWordCount === 1 ? "filler" : "fillers",
    },
  ];

  return (
    <dl className="mt-3 grid grid-cols-3 divide-x divide-vocali-teal-deep/8 rounded-card bg-white py-3.5 text-center shadow-vocali-card">
      {items.map(({ label, value }, index) => (
        <div key={index} className="flex flex-col-reverse">
          <dt className="text-sm font-medium text-vocali-muted">{label}</dt>
          <dd className="text-2xl font-display text-vocali-teal-deep">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TranscriptToggle({
  metrics,
  transcript,
}: {
  metrics: SpeakingMetrics;
  transcript: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const noticed = [
    getFillerBreakdownText(metrics),
    getRepetitionBreakdownText(metrics),
  ].filter(Boolean);

  return (
    <div className="mt-3 rounded-card bg-white shadow-vocali-card">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="feedback-transcript"
        onClick={() => {
          haptic("select");
          setIsOpen(!isOpen);
        }}
        className="flex min-h-13 w-full items-center justify-between px-5 text-base font-bold text-vocali-teal-ink"
      >
        {isOpen ? "Hide transcript" : "See transcript"}
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <div id="feedback-transcript" hidden={!isOpen} className="px-5 pb-5">
        <p className="whitespace-pre-wrap text-base font-medium leading-6 text-vocali-teal-deep">
          {transcript}
        </p>
        {noticed.map((line) => (
          <p key={line} className="mt-2 text-sm font-medium text-vocali-muted">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
