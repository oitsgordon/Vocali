"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { mockChallenges } from "@/data/mockChallenges";
import { getMicrophoneAccessHelp } from "@/lib/microphoneAccess";
import { getAttempts } from "@/lib/attemptStorage";
import { markBackTo } from "@/lib/scrollMemory";
import type { SavedPracticeAttempt } from "@/lib/practiceAttempt";
import { navBack } from "@/components/layout/PageTransition";
import { millisecondsPerSecond, useSmoothCountdown } from "./session/useSmoothCountdown";
import { transcriptionFallbackMessage, requestTranscription } from "./session/requestTranscription";
import { recordingFailedMessage, recordingSaveFailedMessage, logRecordingEvent, getSupportedRecorderMimeType } from "./session/recording";
import { LeaveAttemptDialog } from "./session/LeaveAttemptDialog";
import { countdownDuration, ShuffleView, PlanningView, MicrophoneSetupView, CountdownView } from "./session/PrepViews";
import { useKeepAwake } from "./session/useKeepAwake";
import { SpeakingView } from "./session/SpeakingView";
import { TranscribingView, FeedbackView } from "./session/FeedbackView";
import type { Challenge, SpeakingMetrics, TranscriptStatus } from "@/lib/types";
import type { ReactNode } from "react";
import type { PracticePhase, LeaveConfirmation, RecordingErrorKind } from "./session/types";
import {
  getCategoryBySlug,
  getChallengeById,
  getChallengesByCategory,
  getRandomChallenge,
} from "@/data/mockChallenges";
import { calculateSpeakingMetrics } from "@/lib/speakingMetrics";
import { createSpeechRecorder } from "@/lib/speechRecorder";
import { useTimerStyle } from "@/lib/timerStyle";
import { TurnstileChallenge } from "@/components/auth/TurnstileChallenge";
import { markGuestTrialCompleted } from "@/lib/guestTrial";
import { haptic, setSwipeBackEnabled } from "@/lib/nativeFeel";

/** The last few prompts practised, so shuffle doesn't hand them out again. */
function getRecentChallengeIds() {
  return getAttempts()
    .slice(0, 12)
    .flatMap((attempt) => attempt.challengeId ?? []);
}

type PracticeSessionProps = {
  categorySlug?: string;
  challengeId?: string;
  isDailyChallenge?: boolean;
  isGuestTrial?: boolean;
  planningSeconds?: number;
  source?: "home" | "onboarding" | "practice";
  speakingSeconds?: number;
};

export function PracticeSession({
  categorySlug,
  challengeId,
  isDailyChallenge = false,
  isGuestTrial = false,
  planningSeconds = 30,
  source = "practice",
  speakingSeconds = 60,
}: PracticeSessionProps) {
  const router = useRouter();
  const selectedChallenge = challengeId ? getChallengeById(challengeId) : null;
  const timerStyle = useTimerStyle();
  const [phase, setPhase] = useState<PracticePhase>(
    selectedChallenge ? "planning" : "shuffle",
  );
  const [isPlanningTimeUp, setIsPlanningTimeUp] = useState(false);
  const [leaveConfirmation, setLeaveConfirmation] =
    useState<LeaveConfirmation | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const isPausedForLeave = Boolean(leaveConfirmation) || isLeaving;
  const [recordingNotice, setRecordingNotice] = useState<string | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [challenge, setChallenge] = useState<Challenge | null>(
    selectedChallenge,
  );
  const [planTimerResetKey, setPlanTimerResetKey] = useState(0);
  const [countdownTimerResetKey, setCountdownTimerResetKey] = useState(0);
  const [speakTimerResetKey, setSpeakTimerResetKey] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [renewGuest, setRenewGuest] = useState(false);
  const [retryToken, setRetryToken] = useState<string | null>(null);
  const submitting = useRef(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [recordingErrorKind, setRecordingErrorKind] =
    useState<RecordingErrorKind | null>(null);
  const [transcript, setTranscript] = useState<string | undefined>();
  const [speakingMetrics, setSpeakingMetrics] = useState<
    SpeakingMetrics | undefined
  >();
  const [transcriptStatus, setTranscriptStatus] =
    useState<TranscriptStatus>("not_started");
  const [transcriptionError, setTranscriptionError] = useState<string | null>(
    null,
  );
  const [isPreparingRecording, setIsPreparingRecording] = useState(false);
  const [isStoppingRecording, setIsStoppingRecording] = useState(false);
  const [recordingStream, setRecordingStream] = useState<MediaStream | null>(
    null,
  );
  const [actualDurationSeconds, setActualDurationSeconds] = useState<
    number | undefined
  >();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const recorderMimeTypeRef = useRef<string | undefined>(undefined);
  const stopFallbackRef = useRef<number | null>(null);
  const hasFinalizedRecordingRef = useRef(false);
  const hasStartedMicSetupRef = useRef(false);
  const recordingStartedAtRef = useRef<number | null>(null);
  const speakRemainingMsRef = useRef(speakingSeconds * millisecondsPerSecond);
  const planRemainingMsRef = useRef(planningSeconds * millisecondsPerSecond);
  const countdownRemainingMsRef = useRef(countdownDuration * millisecondsPerSecond);
  const wasRecorderPausedByLeaveRef = useRef(false);
  // Goes up whenever a pending microphone request should be ignored.
  const micRequestRef = useRef(0);
  const savedAttemptRef = useRef<SavedPracticeAttempt | null>(null);
  const category = getCategoryBySlug(categorySlug);
  const challengePool = getChallengesByCategory(category.slug);
  const backHref = source === "practice" ? "/practice" : "/home";
  const backLabel =
    source === "practice" ? "Back to practice" : "Back to home";
  const backControls = {
    backHref,
    backLabel,
    isTimerPaused: isPausedForLeave,
    onBackRequest: requestLeave,
  };

  const stopMicrophoneTracks = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    setRecordingStream(null);
  }, []);

  const clearStopFallback = useCallback(() => {
    if (stopFallbackRef.current !== null) {
      window.clearTimeout(stopFallbackRef.current);
      stopFallbackRef.current = null;
    }
  }, []);

  const clearRecording = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    setAudioUrl(null);
    setAudioBlob(null);
    audioChunksRef.current = [];
    setRecordingError(null);
    setRecordingErrorKind(null);
    setTranscript(undefined);
    setSpeakingMetrics(undefined);
    setTranscriptStatus("not_started");
    setTranscriptionError(null);
    setRecordingNotice(null);
    hasFinalizedRecordingRef.current = false;
    setActualDurationSeconds(undefined);
  }, []);

  const discardCurrentAttempt = useCallback(() => {
    micRequestRef.current += 1;
    clearStopFallback();

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;

      try {
        recorder.stop();
      } catch {
        // The recorder may already be stopping on some browsers.
      }
    }

    mediaRecorderRef.current = null;
    recorderMimeTypeRef.current = undefined;
    stopMicrophoneTracks();
    recordingStartedAtRef.current = null;
    clearRecording();
  }, [clearRecording, clearStopFallback, stopMicrophoneTracks]);

  const pauseRecordingForConfirmation = useCallback(() => {
    const recorder = mediaRecorderRef.current;

    if (recorder?.state !== "recording") {
      return;
    }

    try {
      recorder.pause();
      wasRecorderPausedByLeaveRef.current = true;
    } catch {
      wasRecorderPausedByLeaveRef.current = false;
    }
  }, []);

  const resumeRecordingAfterConfirmation = useCallback(() => {
    const recorder = mediaRecorderRef.current;

    if (!wasRecorderPausedByLeaveRef.current) {
      return;
    }

    wasRecorderPausedByLeaveRef.current = false;

    if (recorder?.state !== "paused") {
      return;
    }

    try {
      recorder.resume();
    } catch {
      setRecordingError(recordingFailedMessage);
      setRecordingErrorKind("recording");
    }
  }, []);

  const finalizeRecording = useCallback(
    (mimeType?: string) => {
      if (hasFinalizedRecordingRef.current) {
        return;
      }

      hasFinalizedRecordingRef.current = true;
      clearStopFallback();

      const chunkMimeType = audioChunksRef.current.find((chunk) => chunk.type)
        ?.type;
      const finalMimeType =
        mimeType || recorderMimeTypeRef.current || chunkMimeType || "audio/webm";
      const audioBlob = new Blob(audioChunksRef.current, {
        type: finalMimeType,
      });

      logRecordingEvent("finalized recording blob", {
        blobSize: audioBlob.size,
        chunkCount: audioChunksRef.current.length,
        mimeType: finalMimeType,
      });

      stopMicrophoneTracks();
      mediaRecorderRef.current = null;
      recorderMimeTypeRef.current = undefined;
      setIsPreparingRecording(false);
      setIsStoppingRecording(false);
      wasRecorderPausedByLeaveRef.current = false;
      setActualDurationSeconds(
        Math.min(
          speakingSeconds,
          Math.max(
            1,
            Math.round(
              (speakingSeconds * millisecondsPerSecond -
                speakRemainingMsRef.current) /
                millisecondsPerSecond,
            ),
          ),
        ),
      );
      recordingStartedAtRef.current = null;

      if (audioBlob.size === 0) {
        setAudioBlob(null);
        setRecordingError(recordingSaveFailedMessage);
        setRecordingErrorKind("recording");
        setPhase("mic_setup");
        return;
      }

      const nextAudioUrl = URL.createObjectURL(audioBlob);
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }

      audioUrlRef.current = nextAudioUrl;
      setAudioBlob(audioBlob);
      setAudioUrl(nextAudioUrl);
      setRecordingError(null);
      setRecordingErrorKind(null);
      setPhase("stopped");
    },
    [clearStopFallback, speakingSeconds, stopMicrophoneTracks],
  );

  const scheduleFinalizeRecording = useCallback(
    (mimeType?: string, delayMs = 120) => {
      clearStopFallback();
      stopFallbackRef.current = window.setTimeout(() => {
        finalizeRecording(mimeType);
      }, delayMs);
    },
    [clearStopFallback, finalizeRecording],
  );

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;

    if (!recorder || recorder.state === "inactive") {
      logRecordingEvent("stop requested without active recorder", {
        recorderState: recorder?.state ?? "missing",
      });
      stopMicrophoneTracks();
      setIsPreparingRecording(false);
      setIsStoppingRecording(false);
      recordingStartedAtRef.current = null;
      recorderMimeTypeRef.current = undefined;
      setRecordingError(recordingSaveFailedMessage);
      setRecordingErrorKind("recording");
      setPhase((currentPhase) =>
        currentPhase === "recording" ? "mic_setup" : currentPhase,
      );
      return;
    }

    setIsStoppingRecording(true);

    try {
      recorder.requestData();
    } catch {
      // Some browsers only allow data to be emitted during stop.
    }

    try {
      logRecordingEvent("stopping recorder", { state: recorder.state });
      recorder.stop();
    } catch {
      finalizeRecording(recorder.mimeType);
      return;
    }

    clearStopFallback();
    stopFallbackRef.current = window.setTimeout(() => {
      finalizeRecording(recorder.mimeType);
    }, 1800);
  }, [
    clearStopFallback,
    finalizeRecording,
    stopMicrophoneTracks,
  ]);

  const startRecording = useCallback(() => {
    const stream = mediaStreamRef.current;

    if (
      typeof MediaRecorder === "undefined"
    ) {
      setRecordingError(getMicrophoneAccessHelp("unsupported"));
      setRecordingErrorKind("unsupported");
      return;
    }

    if (stream?.getTracks().some((track) => track.readyState === "ended")) {
      // The mic was taken away during the countdown, e.g. by a call.
      stopMicrophoneTracks();
      hasStartedMicSetupRef.current = false;
      setPhase("mic_setup");
      return;
    }

    if (!stream) {
      setRecordingError(getMicrophoneAccessHelp("denied"));
      setRecordingErrorKind("permission");
      setPhase("mic_setup");
      return;
    }

    try {
      const selectedMimeType = getSupportedRecorderMimeType();
      const recorder = createSpeechRecorder(stream, selectedMimeType);
      const effectiveMimeType =
        recorder.mimeType || selectedMimeType || undefined;

      mediaRecorderRef.current = recorder;
      recorderMimeTypeRef.current = effectiveMimeType;
      audioChunksRef.current = [];
      hasFinalizedRecordingRef.current = false;
      recordingStartedAtRef.current = Date.now();
      speakRemainingMsRef.current = speakingSeconds * millisecondsPerSecond;
      setSpeakTimerResetKey((current) => current + 1);
      setIsStoppingRecording(false);
      logRecordingEvent("created recorder", {
        requestedMimeType: selectedMimeType ?? "browser default",
        recorderMimeType: recorder.mimeType || "not reported",
      });

      recorder.ondataavailable = (event) => {
        logRecordingEvent("recorder dataavailable", {
          size: event.data.size,
          type: event.data.type || "not reported",
        });

        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstart = () => {
        logRecordingEvent("recorder started", { state: recorder.state });
        setIsPreparingRecording(false);
      };

      recorder.onpause = () => {
        logRecordingEvent("recorder paused", { state: recorder.state });
      };

      recorder.onresume = () => {
        logRecordingEvent("recorder resumed", { state: recorder.state });
      };

      recorder.onerror = (event) => {
        logRecordingEvent("recorder error", event);
        setRecordingError(recordingFailedMessage);
        setRecordingErrorKind("recording");
        clearStopFallback();
        stopMicrophoneTracks();
        setIsPreparingRecording(false);
        setIsStoppingRecording(false);
        setPhase("mic_setup");
      };

      recorder.onstop = () => {
        logRecordingEvent("recorder stopped", { state: recorder.state });
        scheduleFinalizeRecording(recorder.mimeType || effectiveMimeType);
      };

      setRecordingError(null);
      setRecordingErrorKind(null);
      recorder.start(1000);
      setIsPreparingRecording(false);
      setPhase("recording");
    } catch (error) {
      logRecordingEvent("recorder start failed", error);
      stopMicrophoneTracks();
      setIsPreparingRecording(false);
      setIsStoppingRecording(false);
      recordingStartedAtRef.current = null;
      setRecordingError(recordingFailedMessage);
      setRecordingErrorKind("recording");
      setPhase("mic_setup");
    }
  }, [
    clearStopFallback,
    scheduleFinalizeRecording,
    speakingSeconds,
    stopMicrophoneTracks,
  ]);

  const setupMicrophone = useCallback(async () => {
    hasStartedMicSetupRef.current = true;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setRecordingError(getMicrophoneAccessHelp("unsupported"));
      setRecordingErrorKind("unsupported");
      setIsPreparingRecording(false);
      return;
    }

    micRequestRef.current += 1;
    const micRequest = micRequestRef.current;
    clearRecording();
    stopMicrophoneTracks();
    setCountdownTimerResetKey((current) => current + 1);
    setIsPreparingRecording(true);
    setIsStoppingRecording(false);
    setTranscript(undefined);
    setSpeakingMetrics(undefined);
    setTranscriptStatus("not_started");
    setTranscriptionError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (micRequest !== micRequestRef.current) {
        // The person left while the mic was opening. Don't leave it on.
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      mediaStreamRef.current = stream;
      setRecordingStream(stream);
      setRecordingError(null);
      setRecordingErrorKind(null);
      setIsPreparingRecording(false);
      setPhase("countdown");
    } catch (error) {
      if (micRequest !== micRequestRef.current) return;
      stopMicrophoneTracks();
      setIsPreparingRecording(false);
      const isPermissionError =
        error instanceof DOMException &&
        (error.name === "NotAllowedError" || error.name === "SecurityError");

      logRecordingEvent(
        isPermissionError ? "microphone permission error" : "microphone setup error",
        error,
      );
      setRecordingError(
        isPermissionError ? getMicrophoneAccessHelp("denied") : recordingFailedMessage,
      );
      setRecordingErrorKind(isPermissionError ? "permission" : "recording");
      setPhase("mic_setup");
    }
  }, [clearRecording, stopMicrophoneTracks]);

  const enterMicrophoneSetup = useCallback(() => {
    hasStartedMicSetupRef.current = false;
    setPhase("mic_setup");
  }, []);

  useEffect(() => {
    if (phase !== "shuffle") {
      return;
    }

    const carouselTimer = window.setInterval(() => {
      setCarouselIndex((current) => (current + 1) % challengePool.length);
    }, 180);

    const selectTimer = window.setTimeout(() => {
      setChallenge(getRandomChallenge(category.slug, getRecentChallengeIds()));
      setPlanTimerResetKey((current) => current + 1);
      setPhase("planning");
    }, 1200);

    return () => {
      window.clearInterval(carouselTimer);
      window.clearTimeout(selectTimer);
    };
  }, [category.slug, challengePool.length, phase]);

  useEffect(() => {
    if (
      phase !== "mic_setup" ||
      hasStartedMicSetupRef.current ||
      isPausedForLeave
    ) {
      return;
    }

    void setupMicrophone();
  }, [isPausedForLeave, phase, setupMicrophone]);

  const planTimerKey = `plan-${challenge?.id ?? "none"}-${planTimerResetKey}`;
  const planSecondsLeft = useSmoothCountdown({
    durationSeconds: planningSeconds,
    isActive: phase === "planning",
    isPaused: isPausedForLeave,
    // Calm mode never starts recording on its own: when planning time runs
    // out, Vocali waits for the person to tap Start speaking.
    onComplete:
      timerStyle === "challenge"
        ? enterMicrophoneSetup
        : () => setIsPlanningTimeUp(true),
    remainingMsRef: planRemainingMsRef,
    resetKey: planTimerKey,
  });
  const countdownSecondsLeft = useSmoothCountdown({
    durationSeconds: countdownDuration,
    isActive: phase === "countdown",
    isPaused: isPausedForLeave,
    onComplete: startRecording,
    remainingMsRef: countdownRemainingMsRef,
    resetKey: countdownTimerResetKey,
  });
  const speakSecondsLeft = useSmoothCountdown({
    durationSeconds: speakingSeconds,
    isActive: phase === "recording",
    isPaused: isPausedForLeave || isStoppingRecording,
    onComplete: stopRecording,
    remainingMsRef: speakRemainingMsRef,
    resetKey: speakTimerResetKey,
  });

  useKeepAwake(
    phase === "planning" || phase === "countdown" || phase === "recording",
  );

  // A call, a locked phone or switching apps ends the recording. Keep what was
  // said instead of recording silence or losing the rep.
  useEffect(() => {
    if (phase !== "recording" || isPausedForLeave || isStoppingRecording) return;

    function endEarly() {
      setRecordingNotice("Recording stopped when Vocali was interrupted. This is what we got.");
      stopRecording();
    }
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") endEarly();
    }

    const tracks = recordingStream?.getTracks() ?? [];
    document.addEventListener("visibilitychange", onVisibilityChange);
    tracks.forEach((track) => track.addEventListener("ended", endEarly));
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      tracks.forEach((track) => track.removeEventListener("ended", endEarly));
    };
  }, [isPausedForLeave, isStoppingRecording, phase, recordingStream, stopRecording]);

  // Native feel: no stray edge swipe mid-rep, and a tap you can feel when
  // recording starts and stops.
  useEffect(() => {
    const isBusy =
      phase === "countdown" || phase === "recording" || phase === "transcribing";
    setSwipeBackEnabled(!isBusy);
  }, [phase]);

  useEffect(() => () => setSwipeBackEnabled(true), []);

  const previousPhaseRef = useRef(phase);
  useEffect(() => {
    const previousPhase = previousPhaseRef.current;
    previousPhaseRef.current = phase;
    if (previousPhase === phase) return;
    if (phase === "recording" || previousPhase === "recording") haptic("tap");
  }, [phase]);

  useEffect(() => {
    if (isPlanningTimeUp) haptic("warning");
  }, [isPlanningTimeUp]);

  useEffect(() => {
    if (recordingErrorKind) haptic("error");
  }, [recordingErrorKind]);

  useEffect(() => {
    return () => {
      micRequestRef.current += 1;
      const recorder = mediaRecorderRef.current;
      clearStopFallback();

      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onerror = null;
        recorder.onstop = null;
        recorder.stop();
      }

      mediaRecorderRef.current = null;
      recorderMimeTypeRef.current = undefined;
      stopMicrophoneTracks();

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, [clearStopFallback, stopMicrophoneTracks]);

  function resetFlow() {
    savedAttemptRef.current = null;
    stopRecording();
    clearRecording();
    // Try again retries the same prompt instead of shuffling a new one.
    const retryChallenge = challenge ?? selectedChallenge;
    setChallenge(retryChallenge);
    setCarouselIndex(0);
    speakRemainingMsRef.current = speakingSeconds * millisecondsPerSecond;
    setPlanTimerResetKey((current) => current + 1);
    setCountdownTimerResetKey((current) => current + 1);
    setSpeakTimerResetKey((current) => current + 1);
    hasStartedMicSetupRef.current = false;
    setIsPlanningTimeUp(false);
    setRetryToken(null);
    setPhase(retryChallenge ? "planning" : "shuffle");
  }

  function startSpeaking() {
    setIsPlanningTimeUp(false);
    speakRemainingMsRef.current = speakingSeconds * millisecondsPerSecond;
    setActualDurationSeconds(undefined);
    setTranscript(undefined);
    setSpeakingMetrics(undefined);
    setTranscriptStatus("not_started");
    setTranscriptionError(null);
    enterMicrophoneSetup();
  }

  async function submitAttempt() {
    if (!audioBlob || submitting.current || (renewGuest && !retryToken)) return;
    submitting.current = true;
    setTranscript(undefined);
    setTranscriptStatus("processing");
    setTranscriptionError(null);
    setPhase("transcribing");

    const transcription = await requestTranscription(audioBlob, renewGuest ? retryToken : null)
      .catch(() => ({ transcript: "", transcriptStatus: "failed" as const,
        error: transcriptionFallbackMessage, renew: true }));
    submitting.current = false;
    setRetryToken(null);
    if (isGuestTrial && !transcription.transcript) {
      // A provider error can occur after the database reserved the only rep.
      // Keep the recording and require a fresh challenge for a new guest session.
      setRenewGuest(transcription.renew === true);
      setTranscriptStatus("failed");
      setTranscriptionError("Feedback didn’t come through. Your free try is still available.");
      setPhase("stopped");
      return;
    }
    if (isGuestTrial) markGuestTrialCompleted();

    setTranscript(transcription.transcript || undefined);
    setTranscriptStatus(transcription.transcriptStatus);
    setTranscriptionError(transcription.error ?? null);
    setSpeakingMetrics(
      transcription.transcript
        ? calculateSpeakingMetrics({
            transcript: transcription.transcript,
            actualDurationSeconds,
            targetDurationSeconds: speakingSeconds,
          })
        : undefined,
    );
    setPhase("feedback");
  }

  function getLeaveConfirmationForPhase(
    currentPhase: PracticePhase,
  ): LeaveConfirmation | null {
    switch (currentPhase) {
      case "planning":
      case "mic_setup":
      case "countdown":
        return {
          title: "Leave this attempt?",
          description: "Your current practice will reset.",
          actionLabel: "Leave attempt",
        };
      case "recording":
        return {
          title: "Stop and leave this attempt?",
          description: "Your recording will not be saved.",
          actionLabel: "Stop and leave",
        };
      case "stopped":
        return {
          title: "Leave without saving?",
          description: "Your recording and feedback will be lost.",
          actionLabel: "Leave without saving",
        };
      default:
        return null;
    }
  }

  function goBack() {
    markBackTo(backHref);
    router.push(backHref, { scroll: false, transitionTypes: navBack });
  }

  function requestLeave() {
    if (phase === "transcribing") {
      return;
    }

    const confirmation = getLeaveConfirmationForPhase(phase);

    if (!confirmation) {
      goBack();
      return;
    }

    if (phase === "recording") {
      pauseRecordingForConfirmation();
    }

    setLeaveConfirmation(confirmation);
  }

  function confirmLeave() {
    discardCurrentAttempt();
    setIsLeaving(true);
    setLeaveConfirmation(null);
    goBack();
  }

  function renderWithLeaveConfirmation(content: ReactNode) {
    return (
      <>
        {content}
        {leaveConfirmation ? (
          <LeaveAttemptDialog
            confirmation={leaveConfirmation}
            onCancel={() => {
              setLeaveConfirmation(null);
              resumeRecordingAfterConfirmation();
            }}
            onConfirm={confirmLeave}
          />
        ) : null}
      </>
    );
  }

  if (phase === "feedback" && challenge) {
    return (
      <FeedbackView
        actualDurationSeconds={actualDurationSeconds}
        audioBlob={audioBlob}
        backHref={backHref}
        backLabel={backLabel}
        challenge={challenge}
        isDailyChallenge={isDailyChallenge}
        isGuestTrial={isGuestTrial}
        onResend={submitAttempt}
        onSaved={(saved) => {
          savedAttemptRef.current = saved;
        }}
        onTryAgain={resetFlow}
        savedAttemptRef={savedAttemptRef}
        speakingSeconds={speakingSeconds}
        speakingMetrics={speakingMetrics}
        transcript={transcript}
        transcriptStatus={transcriptStatus}
        transcriptionError={transcriptionError}
      />
    );
  }

  if (phase === "transcribing") {
    return (
      <TranscribingView
        backHref={backHref}
        backLabel="Finishing your attempt..."
        isBackDisabled
      />
    );
  }

  if (phase === "shuffle") {
    return (
      <ShuffleView
        backHref={backHref}
        backLabel={backLabel}
        carouselIndex={carouselIndex}
        categoryLabel={category.label}
        challenges={challengePool}
        planningSeconds={planningSeconds}
      />
    );
  }

  if (phase === "planning" && challenge) {
    return renderWithLeaveConfirmation(
      <PlanningView
        {...backControls}
        challenge={challenge}
        planningSeconds={planningSeconds}
        isTimeUp={isPlanningTimeUp}
        secondsLeft={planSecondsLeft}
        timerResetKey={planTimerKey}
        speakingSeconds={speakingSeconds}
        timerStyle={timerStyle}
        onStartSpeaking={startSpeaking}
      />,
    );
  }

  if (phase === "mic_setup") {
    return renderWithLeaveConfirmation(
      <MicrophoneSetupView
        {...backControls}
        challenge={challenge ?? challengePool[carouselIndex] ?? mockChallenges[0]}
        errorKind={recordingErrorKind}
        isPreparingRecording={isPreparingRecording}
        onRetry={() => void setupMicrophone()}
      />,
    );
  }

  if (phase === "countdown") {
    return renderWithLeaveConfirmation(
      <CountdownView
        {...backControls}
        challenge={challenge ?? challengePool[carouselIndex] ?? mockChallenges[0]}
        secondsLeft={countdownSecondsLeft}
        timerResetKey={countdownTimerResetKey}
        speakingSeconds={speakingSeconds}
      />,
    );
  }

  return renderWithLeaveConfirmation(
    <SpeakingView
      challenge={challenge ?? challengePool[carouselIndex] ?? mockChallenges[0]}
      phase={phase}
      audioUrl={audioUrl}
      audioMeterStream={recordingStream}
      {...backControls}
      errorMessage={recordingError}
      retryNotice={phase === "stopped" && (isGuestTrial || recordingNotice) ? (
        <>
          {recordingNotice && <p role="status" className="rounded-control bg-white p-3 text-center text-sm font-semibold text-vocali-teal-deep">{recordingNotice}</p>}
          {transcriptionError && <p role="alert" className="rounded-control bg-white p-3 text-center text-sm font-semibold text-vocali-teal-deep">{transcriptionError}</p>}
          {renewGuest && <TurnstileChallenge onToken={setRetryToken} onError={() => { /* The widget displays its own errors. */ }} />}
        </>
      ) : null}
      waitingForToken={renewGuest && !retryToken}
      errorKind={recordingErrorKind}
      isPreparingRecording={isPreparingRecording}
      isStoppingRecording={isStoppingRecording}
      planningSeconds={planningSeconds}
      secondsLeft={speakSecondsLeft}
      timerResetKey={speakTimerResetKey}
      speakingSeconds={speakingSeconds}
      timerStyle={timerStyle}
      onStart={startRecording}
      onStop={stopRecording}
      onSubmit={submitAttempt}
      onTryAgain={resetFlow}
    />,
  );
}
