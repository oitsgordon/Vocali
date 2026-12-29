"use client";

import { useEffect, useState } from "react";
import { Mic, RotateCcw, Send, Square } from "lucide-react";
import { Mascot } from "@/components/brand/Mascot";
import { getSoftTimerLabel } from "@/lib/timerStyle";
import { PracticeHeader } from "./PracticeHeader";
import { SmoothTimerRing } from "./SmoothTimerRing";
import type { TimerStyle } from "@/lib/timerStyle";
import type { Challenge } from "@/lib/types";
import type { ReactNode } from "react";
import type { PracticePhase, RecordingErrorKind, BackControlProps } from "./types";

type AudioContextWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function getAudioContextConstructor() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.AudioContext ?? (window as AudioContextWindow).webkitAudioContext ?? null;
}

type SpeakingViewProps = {
  challenge: Challenge;
  phase: PracticePhase;
  audioUrl: string | null;
  audioMeterStream: MediaStream | null;
  errorMessage: string | null;
  errorKind: RecordingErrorKind | null;
  isPreparingRecording: boolean;
  isStoppingRecording: boolean;
  planningSeconds: number;
  timerResetKey: string | number;
  secondsLeft: number;
  speakingSeconds: number;
  timerStyle: TimerStyle;
  onStart: () => void;
  onStop: () => void;
  retryNotice: ReactNode;
  waitingForToken: boolean;
  onSubmit: () => void;
  onTryAgain: () => void;
} & BackControlProps;

function SoundLevelMeter({
  isActive,
  stream,
}: {
  isActive: boolean;
  stream: MediaStream | null;
}) {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!isActive || !stream) {
      return;
    }

    const AudioContextConstructor = getAudioContextConstructor();

    if (!AudioContextConstructor) {
      return;
    }

    let animationFrame: number | null = null;
    let audioContext: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let isDisposed = false;
    let lastStateUpdateAt = 0;

    try {
      audioContext = new AudioContextConstructor();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;

      source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      const sampleData = new Uint8Array(analyser.fftSize);

      function updateLevel(frameTime: number) {
        analyser.getByteTimeDomainData(sampleData);

        let sumSquares = 0;
        for (const sample of sampleData) {
          const centeredSample = (sample - 128) / 128;
          sumSquares += centeredSample * centeredSample;
        }

        const rootMeanSquare = Math.sqrt(sumSquares / sampleData.length);
        const nextLevel = Math.min(1, rootMeanSquare * 3.4);

        if (frameTime - lastStateUpdateAt > 48) {
          lastStateUpdateAt = frameTime;
          setLevel((currentLevel) => currentLevel * 0.68 + nextLevel * 0.32);
        }

        animationFrame = window.requestAnimationFrame(updateLevel);
      }

      const startMeter = () => {
        if (!isDisposed) {
          animationFrame = window.requestAnimationFrame(updateLevel);
        }
      };

      if (audioContext.state === "suspended") {
        void audioContext.resume().then(startMeter).catch(() => {
          // Audio metering is optional; recording continues if analysis fails.
        });
      } else {
        startMeter();
      }
    } catch {
      // Audio metering is optional; recording continues if analysis fails.
    }

    return () => {
      isDisposed = true;

      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
      }

      source?.disconnect();
      void audioContext?.close().catch(() => undefined);
    };
  }, [isActive, stream]);

  const barMultipliers = [0.46, 0.72, 1, 0.72, 0.46];
  const displayLevel = isActive && stream ? level : 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[18%] left-1/2 flex -translate-x-1/2 items-end gap-1.5"
    >
      {barMultipliers.map((multiplier, index) => {
        const barLevel = Math.max(0.12, displayLevel * multiplier);

        return (
          <span
            key={`${multiplier}-${index}`}
            className="w-1.5 rounded-full bg-vocali-teal-deep transition-[height,opacity] duration-75 ease-out"
            style={{
              height: `${0.45 + barLevel * 1.65}rem`,
              opacity: 0.62 + barLevel * 0.38,
            }}
          />
        );
      })}
    </div>
  );
}

export function SpeakingView({
  challenge,
  phase,
  audioUrl,
  audioMeterStream,
  backHref,
  backLabel,
  isTimerPaused,
  onBackRequest,
  errorMessage,
  isPreparingRecording,
  isStoppingRecording,
  planningSeconds,
  timerResetKey,
  secondsLeft,
  speakingSeconds,
  timerStyle,
  onStart,
  onStop,
  retryNotice,
  waitingForToken,
  onSubmit,
  onTryAgain,
}: SpeakingViewProps) {
  const isSoftTimer = timerStyle === "soft";
  const isRecordingPhase = phase === "recording";
  const isStoppedPhase = phase === "stopped";
  const helperText =
    isPreparingRecording
      ? "Opening your mic..."
      : isStoppingRecording
        ? "Saving your replay..."
      : phase === "recording"
      ? null
      : phase === "stopped"
        ? null
        : `You have ${speakingSeconds} seconds. Say it out loud.`;

  return (
    <section
      className={
        isRecordingPhase || isStoppedPhase
          ? "vocali-session-timed overflow-y-auto"
          : "vocali-safe-top vocali-safe-top-tight vocali-safe-bottom flex min-h-dvh flex-col px-5 pb-7 pt-6 sm:min-h-[860px]"
      }
    >
      <PracticeHeader
        backHref={backHref}
        backLabel={backLabel}
        onBackRequest={onBackRequest}
        confirmsLeave
      />

      <div
        className={
          isRecordingPhase || isStoppedPhase
            ? "vocali-session-prompt-card bg-white shadow-vocali-card"
            : "mt-8 rounded-panel bg-white p-5 shadow-vocali-card"
        }
      >
        <div className="vocali-session-chip-row flex flex-wrap">
          <span className="vocali-session-chip vocali-session-chip--teal">
            {challenge.category}
          </span>
          <span className="vocali-session-chip vocali-session-chip--orange">
            {planningSeconds} sec plan
          </span>
          <span className="vocali-session-chip vocali-session-chip--teal">
            {speakingSeconds} sec speak
          </span>
        </div>

        <p className="vocali-session-eyebrow font-bold uppercase tracking-[0.1em] text-vocali-muted">
          Speaking prompt
        </p>
        <h1 className="vocali-session-prompt-title font-display text-vocali-teal-deep">
          {challenge.prompt}
        </h1>
      </div>

      <div
        className={
          isRecordingPhase || isStoppedPhase
            ? isStoppedPhase ? "vocali-session-center vocali-replay-center" : "vocali-session-center"
            : "flex flex-1 flex-col items-center justify-center py-8 text-center"
        }
      >
        {isStoppedPhase ? (
          <div className="vocali-pop-in relative">
            <Mascot mood="celebrating" size="clamp(4.5rem, 12dvh, 6rem)" />
          </div>
        ) : (
          <>
            <div className="vocali-recording-stage relative flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-[#E2F3EF]/70" />
              {phase === "recording" ? (
                <div className="vocali-pop-in absolute -left-[18%] -top-[6%] z-10">
                  <Mascot mood="listening" size="clamp(3rem, 8.5dvh, 4.5rem)" />
                </div>
              ) : null}
              <SmoothTimerRing
                color="#00A7A5"
                className="vocali-recording-ring absolute overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(0_167_165/0.12)]"
                durationSeconds={speakingSeconds}
                isPaused={!isRecordingPhase || isTimerPaused || isStoppingRecording}
                resetKey={timerResetKey}
                trackColor="#E2F3EF"
              />
              {/* Decorative: the single action button sits below. */}
              <div
                aria-hidden="true"
                className={
                  phase === "recording"
                    ? "vocali-recording-button relative flex items-center justify-center rounded-full bg-vocali-orange text-vocali-teal-deep shadow-[0_18px_34px_rgb(255_122_26/0.24)]"
                    : "vocali-recording-button relative flex items-center justify-center rounded-full bg-vocali-orange text-vocali-teal-deep shadow-[0_18px_34px_rgb(255_122_26/0.24)] "
                }
              >
              {phase === "recording" ? (
                <>
                  <Square className="mb-6 h-[clamp(2.2rem,7dvh,3rem)] w-[clamp(2.2rem,7dvh,3rem)] fill-current" />
                  <SoundLevelMeter
                    isActive={!isStoppingRecording && !isTimerPaused}
                    stream={audioMeterStream}
                  />
                </>
              ) : (
                  <Mic className="h-[clamp(2.7rem,8dvh,4rem)] w-[clamp(2.7rem,8dvh,4rem)]" />
                )}
              </div>
            </div>

            {isSoftTimer && isRecordingPhase ? (
              <p className="vocali-session-heading mt-3 font-semibold tracking-[-0.03em] text-vocali-teal-deep">
                {getSoftTimerLabel("speaking", secondsLeft)}
                <span className="sr-only">, {secondsLeft} seconds left</span>
              </p>
            ) : (
              <p className="vocali-timer-number font-semibold tracking-[-0.06em] text-vocali-teal-deep">
                {secondsLeft}
              </p>
            )}
          </>
        )}
        <p className={`vocali-session-status text-base font-semibold text-vocali-teal-ink ${isStoppedPhase ? "mt-2" : "mt-1"}`}>
          {isPreparingRecording
            ? "Opening mic"
            : isStoppingRecording
              ? "Preparing replay"
            : phase === "recording"
            ? "Recording"
            : phase === "stopped"
              ? "Ready for feedback?"
              : "Ready to speak"}
        </p>
        {helperText && !isStoppedPhase ? (
          <p className="vocali-session-helper mt-2 max-w-xs text-sm font-medium leading-5 text-vocali-muted">
            {helperText}
          </p>
        ) : null}
        {errorMessage ? (
          <div className="mt-5 rounded-control border-2 border-vocali-orange/30 bg-white p-4 text-left shadow-vocali-button">
            <p className="text-sm font-semibold text-vocali-orange-ink">
              Recording needs attention
            </p>
            <p className="mt-1 text-sm font-medium leading-5 text-vocali-muted">
              {errorMessage}
            </p>
          </div>
        ) : null}
      </div>

      <SpeakingActions
        phase={phase}
        audioUrl={audioUrl}
        isPreparingRecording={isPreparingRecording}
        isStoppingRecording={isStoppingRecording}
        onStart={onStart}
        onStop={onStop}
        retryNotice={retryNotice}
        waitingForToken={waitingForToken}
        onSubmit={onSubmit}
        onTryAgain={onTryAgain}
      />
    </section>
  );
}

type SpeakingActionsProps = {
  phase: PracticePhase;
  audioUrl: string | null;
  isPreparingRecording: boolean;
  isStoppingRecording: boolean;
  onStart: () => void;
  onStop: () => void;
  retryNotice: ReactNode;
  waitingForToken: boolean;
  onSubmit: () => void;
  onTryAgain: () => void;
};

function SpeakingActions({
  phase,
  audioUrl,
  isPreparingRecording,
  isStoppingRecording,
  onStart,
  onStop,
  retryNotice,
  waitingForToken,
  onSubmit,
  onTryAgain,
}: SpeakingActionsProps) {
  if (phase === "stopped") {
    return (
      <div className="vocali-speaking-actions space-y-2.5">
        {audioUrl ? (
          <div className="vocali-replay-card rounded-control bg-white p-3 shadow-vocali-button">
            <p className="mb-2 text-sm font-semibold text-vocali-teal-deep">
              Your recording
            </p>
            <audio controls src={audioUrl} className="w-full" />
          </div>
        ) : null}
        {retryNotice}
        <p id="audio-disclosure" className="text-center text-sm leading-5 text-vocali-teal-deep">
          Allow Vocali to send this recording to OpenAI for a transcript and feedback?
        </p>
        <div className="grid grid-cols-[1fr_1.45fr] gap-2">
          <button
            type="button"
            onClick={onTryAgain}
            className="flex h-12 items-center justify-center gap-2 rounded-control border-2 border-vocali-teal-ink bg-white px-3 text-sm font-semibold text-vocali-teal-deep"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            Redo
          </button>
          <button
            type="button"
            aria-describedby="audio-disclosure"
            disabled={waitingForToken}
            onClick={onSubmit}
            className="flex h-12 items-center justify-center gap-2 rounded-control bg-vocali-orange px-3 text-sm font-black text-vocali-teal-deep shadow-vocali-cta disabled:opacity-50"
          >
            <Send className="h-4 w-4 shrink-0" />
            Allow &amp; send
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={phase === "recording" ? onStop : onStart}
      disabled={isPreparingRecording || isStoppingRecording}
      className={
        phase === "recording"
          ? "vocali-session-action flex w-full items-center justify-center gap-3 rounded-control bg-vocali-orange px-5 text-lg font-black text-vocali-teal-deep shadow-vocali-cta"
          : "flex h-16 w-full items-center justify-center gap-3 rounded-control bg-vocali-orange px-5 text-lg font-black text-vocali-teal-deep shadow-vocali-cta disabled:opacity-70"
      }
    >
      {phase === "recording" ? (
        <>
          <Square className="h-5 w-5 fill-current" />
          {isStoppingRecording ? "Preparing replay..." : "I'm done"}
        </>
      ) : (
        <>
          <Mic className="h-5 w-5" />
          {isPreparingRecording ? "Opening mic..." : "Start recording"}
        </>
      )}
    </button>
  );
}
