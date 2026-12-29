"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Celebration } from "@/components/brand/Celebration";
import { Send } from "lucide-react";
import { markBackTo } from "@/lib/scrollMemory";
import type { RefObject } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { ExpandableTranscript } from "@/components/shared/ExpandableTranscript";
import { isShortAnswer, getFeedbackInsights, unmeasuredFeedback } from "@/lib/feedbackInsights";
import { persistPracticeAttempt } from "@/lib/practiceAttempt";
import { getFillerBreakdownText, getRepetitionBreakdownText } from "@/lib/speakingBreakdownText";
import { queueStreakCelebration } from "@/lib/streakCelebration";
import { closeGuestTrialSession } from "@/lib/authStore";
import { navBack, navForward } from "@/components/layout/PageTransition";
import { haptic, maybeRequestReview } from "@/lib/nativeFeel";
import { getAttempts } from "@/lib/attemptStorage";
import { PracticeHeader } from "./PracticeHeader";
import type { SavedPracticeAttempt } from "@/lib/practiceAttempt";
import type { Challenge, FeedbackSignal, SpeakingMetrics, TranscriptStatus } from "@/lib/types";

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
  const feedbackRows: Array<{
    breakdown?: string | null;
    signal: FeedbackSignal;
    title: string;
  }> = (measuredInsights?.feedbackRows ?? []).map((row) => ({
    ...row,
    breakdown:
      row.type === "filler"
        ? getFillerBreakdownText(speakingMetrics)
        : row.type === "repetition"
          ? getRepetitionBreakdownText(speakingMetrics)
          : null,
  }));
  const canResend = !speakingMetrics && audioBlob !== null && !isGuestTrial;
  const nextAction =
    measuredInsights?.nextAction ?? unmeasuredFeedback.nextAction;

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

      <div className="mt-8 rounded-panel bg-white p-5 shadow-vocali-card">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            {speakingMetrics ? <Celebration /> : null}
            <Mascot mood={speakingMetrics ? "celebrating" : "idle"} size="5.5rem" />
          </div>
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.1em] text-vocali-muted">
              {speakingMetrics ? "Your feedback" : "No feedback yet"}
            </p>
            <h1 className="text-4xl font-display text-vocali-teal-deep">
              {speakingMetrics ? "Nice rep!" : "Your rep is safe"}
            </h1>
          </div>
        </div>

        {speakingMetrics ? null : (
          <p className="mt-5 text-base font-medium leading-6 text-vocali-muted">
            We couldn&apos;t get your transcript. The rep still counts, and you can send the same recording again.
          </p>
        )}

        {!isGuestTrial ? (
          <p
            role="status"
            className="mt-3 text-sm font-semibold text-vocali-teal-ink"
          >
            {isSaved ? "Saved to your progress" : "Saving to your progress..."}
          </p>
        ) : null}

        {transcript ? (
          <div className="mt-5 rounded-control bg-vocali-cream/70 p-4">
            <p className="text-sm font-medium uppercase tracking-[0.1em] text-vocali-muted">
              Transcript
            </p>
            <ExpandableTranscript transcript={transcript} />
          </div>
        ) : transcriptionError ? (
          <div className="mt-5 rounded-control border border-vocali-orange/25 bg-vocali-orange/8 p-4">
            <p className="text-sm font-semibold text-vocali-orange-ink">
              What happened
            </p>
            <p className="mt-1 text-sm font-medium leading-5 text-vocali-muted">
              {transcriptionError}
            </p>
          </div>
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

        {speakingMetrics && measuredInsights ? (
          <MetricsSnapshot
            metrics={speakingMetrics}
            timeUsedContext={measuredInsights.timeUsedContext}
          />
        ) : null}

        <div className="mt-6 space-y-3">
          {feedbackRows.map(({ breakdown, signal, title }) => (
            <div
              key={title}
              className="rounded-control border border-vocali-border/70 bg-vocali-cream/55 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium uppercase tracking-[0.1em] text-vocali-muted">
                  {title}
                </p>
                <span className="shrink-0 rounded-full bg-vocali-teal/12 px-3 py-1 text-xs font-semibold text-vocali-teal-ink">
                  {signal.label}
                </span>
              </div>
              <p className="mt-2 text-base font-bold leading-6 text-vocali-teal-deep">
                {signal.note}
              </p>
              {breakdown ? (
                <p className="mt-3 rounded-full bg-white px-3 py-1.5 text-xs font-medium leading-4 text-vocali-muted">
                  {breakdown}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {canResend ? null : (
        <div className="mt-5 rounded-panel bg-vocali-teal-deep p-5 text-white shadow-vocali-panel">
          <p className="text-sm font-semibold text-[#8be4dd]">Try next</p>
          <p className="mt-2 text-xl font-display leading-7">
            {nextAction}
          </p>
          <p className="mt-3 text-sm font-bold leading-5 text-white/70">
            Keep the next attempt simple. One small adjustment is enough.
          </p>
        </div>
      )}

      <div className={`mt-auto gap-3 pt-7 ${isGuestTrial ? "block" : "grid grid-cols-2"}`}>
        {!isGuestTrial ? (
          <button
            type="button"
            onClick={onTryAgain}
            className="flex h-16 items-center justify-center rounded-control border-2 border-vocali-teal-ink bg-white text-lg font-bold text-vocali-teal-ink"
          >
            {canResend ? "Record again" : "Try again"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void leaveFeedback("/home")}
          disabled={isFinishing}
          className={
            canResend
              ? "flex h-16 w-full items-center justify-center rounded-control text-lg font-bold text-vocali-teal-ink"
              : "flex h-16 w-full items-center justify-center rounded-control bg-vocali-orange text-lg font-black text-vocali-teal-deep shadow-vocali-cta"
          }
        >
          {isFinishing ? "One moment..." : isGuestTrial ? "Continue" : "Finish"}
        </button>
      </div>
    </section>
  );
}

function MetricsSnapshot({
  metrics,
  timeUsedContext,
}: {
  metrics: SpeakingMetrics;
  timeUsedContext: string;
}) {
  const metricItems = [
    {
      label: "Words",
      value: `${metrics.wordCount}`,
      note: "spoken",
    },
    {
      label: "Pace",
      value: isShortAnswer(metrics) ? "–" : `${metrics.wordsPerMinute}`,
      note: "words/min",
    },
    {
      label: "Fillers",
      value: `${metrics.fillerWordCount}`,
      note: "noticed",
    },
  ];

  return (
    <div className="mt-5 rounded-control border border-vocali-border/70 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium uppercase tracking-[0.1em] text-vocali-muted">
          Speaking metrics
        </p>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {metricItems.map((item) => (
          <div
            key={item.label}
            className="rounded-control bg-vocali-cream/70 p-3 text-center"
          >
            <p className="text-2xs font-medium uppercase tracking-[0.1em] text-vocali-muted">
              {item.label}
            </p>
            <p className="mt-1 text-2xl font-display text-vocali-teal-deep">
              {item.value}
            </p>
            <p className="text-2xs font-medium text-vocali-muted">
              {item.note}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs font-medium leading-5 text-vocali-muted">
        {timeUsedContext}
      </p>
    </div>
  );
}
