"use client";

import Link from "next/link";
import { Clock3, Mic } from "lucide-react";
import { Mascot } from "@/components/brand/Mascot";
import { mockChallenges } from "@/data/mockChallenges";
import { getMicrophoneAccessHelp } from "@/lib/microphoneAccess";
import { getSoftTimerLabel } from "@/lib/timerStyle";
import { navBack } from "@/components/layout/PageTransition";
import { PracticeHeader } from "./PracticeHeader";
import { SmoothTimerRing } from "./SmoothTimerRing";
import type { TimerStyle } from "@/lib/timerStyle";
import type { Challenge } from "@/lib/types";
import type { RecordingErrorKind, BackControlProps } from "./types";

export const countdownDuration = 3;

export function ShuffleView({
  backHref,
  backLabel,
  carouselIndex,
  categoryLabel,
  challenges,
  planningSeconds,
}: {
  backHref: string;
  backLabel: string;
  carouselIndex: number;
  categoryLabel: string;
  challenges: Challenge[];
  planningSeconds: number;
}) {
  const visibleChallenge = challenges[carouselIndex] ?? mockChallenges[0];

  return (
    <section className="vocali-session-timed">
      <PracticeHeader backHref={backHref} backLabel={backLabel} />

      <div className="vocali-session-center">
        <Mascot mood="thinking" size="clamp(4.5rem, 12dvh, 6.5rem)" />
        <p className="vocali-session-status mt-5 text-sm font-bold uppercase tracking-[0.1em] text-vocali-teal">
          {categoryLabel}
        </p>
        <h1 className="vocali-session-heading mt-2 font-display text-vocali-teal-deep">
          Picking a prompt...
        </h1>
        <div className="vocali-session-prompt-card w-full bg-white shadow-vocali-card">
          <p className="text-sm font-medium uppercase tracking-[0.1em] text-vocali-muted">
            Shuffling
          </p>
          <p className="vocali-session-prompt-title font-semibold tracking-[-0.03em] text-vocali-teal-deep">
            {visibleChallenge.prompt}
          </p>
        </div>
        <p className="vocali-session-helper mx-auto mt-4 max-w-xs text-sm font-medium leading-5 text-vocali-muted">
          The app will choose one prompt, then your {planningSeconds}-second
          planning timer starts.
        </p>
      </div>
    </section>
  );
}

type PlanningViewProps = {
  challenge: Challenge;
  isTimeUp?: boolean;
  planningSeconds: number;
  secondsLeft: number;
  timerResetKey: string | number;
  speakingSeconds: number;
  timerStyle: TimerStyle;
  onStartSpeaking: () => void;
} & BackControlProps;

export function PlanningView({
  isTimeUp = false,
  backHref,
  backLabel,
  onBackRequest,
  challenge,
  planningSeconds,
  secondsLeft,
  isTimerPaused,
  timerResetKey,
  speakingSeconds,
  timerStyle,
  onStartSpeaking,
}: PlanningViewProps) {
  const isSoftTimer = timerStyle === "soft";

  return (
    <section className="vocali-session-timed">
      <PracticeHeader
        backHref={backHref}
        backLabel={backLabel}
        onBackRequest={onBackRequest}
        confirmsLeave
      />

      <div className="vocali-session-prompt-card bg-vocali-teal-deep text-white shadow-vocali-panel">
        <div className="vocali-session-chip-row flex flex-wrap">
          <span className="vocali-session-chip vocali-session-chip--dark-teal">
            <Clock3 className="h-3.5 w-3.5" />
            {planningSeconds}-second planning time
          </span>
          <span className="vocali-session-chip vocali-session-chip--dark-orange">
            {speakingSeconds} sec speak
          </span>
        </div>

        <p className="vocali-session-eyebrow font-bold uppercase tracking-[0.1em] text-[#8be4dd]">
          Your prompt
        </p>
        <h1 className="vocali-session-prompt-title font-display">
          {challenge.prompt}
        </h1>
      </div>

      <div className="vocali-session-center">
        <SmoothTimerRing
          color="#ff7a1a"
          className="vocali-ring-plan relative flex items-center justify-center overflow-hidden rounded-full shadow-vocali-card"
          isPaused={isTimerPaused}
          resetKey={timerResetKey}
          durationSeconds={planningSeconds}
          trackColor="#ffffff"
        >
          <div className="vocali-ring-plan-inner relative flex flex-col items-center justify-center rounded-full bg-white text-vocali-orange">
            {isSoftTimer ? (
              <>
                <Mascot mood="thinking" size="78%" />
                <span className="sr-only">{secondsLeft} seconds left to plan</span>
              </>
            ) : (
              <>
                <span className="vocali-timer-number font-semibold tracking-[-0.06em]">
                  {secondsLeft}
                </span>
                <span className="text-sm font-bold uppercase tracking-[0.1em]">
                  seconds
                </span>
              </>
            )}
          </div>
        </SmoothTimerRing>
        <p className="vocali-session-status mt-5 text-lg font-bold text-vocali-teal">
          {isTimeUp
            ? "Ready when you are"
            : isSoftTimer
              ? getSoftTimerLabel("planning", secondsLeft)
              : "Plan your answer"}
        </p>
        <p className="vocali-planning-instruction mt-2 max-w-xs text-sm font-medium text-vocali-muted">
          {isTimeUp
            ? "Take a breath. Start when you're ready."
            : "One opening point, one example."}
        </p>
      </div>

      <button
        type="button"
        onClick={onStartSpeaking}
        className="vocali-session-action flex w-full items-center justify-center gap-3 rounded-control bg-vocali-orange px-5 text-lg font-black text-white shadow-vocali-cta"
      >
        Start speaking
        <Mic className="h-6 w-6" strokeWidth={3} />
      </button>
    </section>
  );
}

type MicrophoneSetupViewProps = {
  challenge: Challenge;
  errorKind: RecordingErrorKind | null;
  isPreparingRecording: boolean;
  onRetry: () => void;
} & BackControlProps;

export function MicrophoneSetupView({
  backHref,
  backLabel,
  onBackRequest,
  challenge,
  errorKind,
  isPreparingRecording,
  onRetry,
}: MicrophoneSetupViewProps) {
  const isRecordingProblem = errorKind === "recording";
  const isUnsupported = errorKind === "unsupported";
  const heading = isRecordingProblem
    ? "Recording didn't save"
    : isUnsupported
      ? "Recording is not supported here"
      : "Allow microphone access";
  const helper = isRecordingProblem
    ? "The replay didn't save. Try again."
    : isUnsupported
      ? getMicrophoneAccessHelp("unsupported")
      : errorKind === "permission"
        ? getMicrophoneAccessHelp("denied")
        : "Needed to record your answer.";
  const retryLabel = isPreparingRecording
    ? "Opening mic..."
    : isUnsupported
      ? "Back to practice"
      : "Try again";
  const actionClassName =
    "vocali-session-action flex w-full items-center justify-center gap-3 rounded-control bg-vocali-orange px-5 text-lg font-black text-white shadow-vocali-cta disabled:opacity-70";

  return (
    <section className="vocali-session-timed">
      <PracticeHeader
        backHref={backHref}
        backLabel={backLabel}
        onBackRequest={onBackRequest}
        confirmsLeave
      />

      <div className="vocali-session-prompt-card bg-white shadow-vocali-card">
        <p className="vocali-session-eyebrow font-bold uppercase tracking-[0.1em] text-vocali-muted">
          Speaking prompt
        </p>
        <h1 className="vocali-session-prompt-title font-display text-vocali-teal-deep">
          {challenge.prompt}
        </h1>
      </div>

      <div className="vocali-session-center">
        <div className="flex h-[clamp(8rem,28dvh,11rem)] w-[clamp(8rem,28dvh,11rem)] items-center justify-center rounded-full bg-white text-vocali-orange shadow-vocali-card">
          <Mic className="h-[clamp(3.5rem,12dvh,5rem)] w-[clamp(3.5rem,12dvh,5rem)]" strokeWidth={3} />
        </div>
        <h2 className="vocali-session-heading mt-5 max-w-xs font-display text-vocali-teal-deep">
          {heading}
        </h2>
        <p className="vocali-session-body mt-3 max-w-xs text-sm font-medium leading-5 text-vocali-muted">
          {helper}
        </p>
      </div>

      {isUnsupported ? (
        <Link href="/practice" scroll={false} transitionTypes={navBack} data-nav-back className={actionClassName}>
          {retryLabel}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onRetry}
          disabled={isPreparingRecording}
          aria-label={retryLabel}
          className={actionClassName}
        >
          <Mic className="h-6 w-6" strokeWidth={3} />
          {retryLabel}
        </button>
      )}
    </section>
  );
}

type CountdownViewProps = {
  challenge: Challenge;
  secondsLeft: number;
  timerResetKey: string | number;
  speakingSeconds: number;
} & BackControlProps;

export function CountdownView({
  backHref,
  backLabel,
  onBackRequest,
  challenge,
  secondsLeft,
  isTimerPaused,
  timerResetKey,
  speakingSeconds,
}: CountdownViewProps) {
  return (
    <section className="vocali-session-timed">
      <PracticeHeader
        backHref={backHref}
        backLabel={backLabel}
        onBackRequest={onBackRequest}
        confirmsLeave
      />

      <div className="vocali-session-prompt-card bg-white shadow-vocali-card">
        <div className="vocali-session-chip-row flex flex-wrap">
          <span className="vocali-session-chip vocali-session-chip--teal">
            {speakingSeconds} sec speak
          </span>
          <span className="vocali-session-chip vocali-session-chip--orange">
            Mic ready
          </span>
        </div>
        <p className="vocali-session-eyebrow font-bold uppercase tracking-[0.1em] text-vocali-muted">
          Speaking prompt
        </p>
        <h1 className="vocali-session-prompt-title font-display text-vocali-teal-deep">
          {challenge.prompt}
        </h1>
      </div>

      <div className="vocali-session-center">
        <SmoothTimerRing
          color="#ff7a1a"
          className="vocali-ring-countdown relative flex items-center justify-center overflow-hidden rounded-full shadow-vocali-card"
          isPaused={isTimerPaused}
          resetKey={timerResetKey}
          durationSeconds={countdownDuration}
          trackColor="#ffffff"
        >
          <div className="vocali-ring-countdown-inner relative flex flex-col items-center justify-center rounded-full bg-white text-vocali-orange">
            <span className="vocali-countdown-number font-semibold tracking-[-0.07em]">
              {secondsLeft}
            </span>
          </div>
        </SmoothTimerRing>
        <p className="vocali-session-status mt-5 text-sm font-bold uppercase tracking-[0.1em] text-vocali-teal">
          Get ready
        </p>
        <h2 className="vocali-session-heading mt-2 font-display text-vocali-teal-deep">
          Recording starts in...
        </h2>
        <p className="vocali-session-helper mt-3 max-w-xs text-sm font-medium leading-5 text-vocali-muted">
          Take a breath. Start with one clear sentence.
        </p>
      </div>
    </section>
  );
}
