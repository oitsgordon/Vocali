import { getAttempts, getTodayAttempt, saveAttempt } from "@/lib/attemptStorage";
import { createAttemptId } from "@/lib/attemptId";
import { getTodayKey } from "@/lib/dailyChallenge";
import {
  unmeasuredAttemptLabel,
  unmeasuredFeedback,
  type FeedbackInsights,
} from "@/lib/feedbackInsights";
import { markGuestTrialCompleted } from "@/lib/guestTrial";
import { saveRecording } from "@/lib/recordingStorage";
import type {
  Challenge,
  SpeakingMetrics,
  TranscriptStatus,
} from "@/lib/types";

export type SavedPracticeAttempt = {
  attemptId: string;
  completedAt: string;
  dateKey: string;
  isFirstAttemptToday: boolean;
};

export async function persistPracticeAttempt({
  actualDurationSeconds,
  audioBlob,
  challenge,
  existing,
  isDailyChallenge,
  isGuestTrial,
  measuredInsights,
  speakingMetrics,
  speakingSeconds,
  transcript,
  transcriptStatus,
}: {
  actualDurationSeconds?: number;
  audioBlob: Blob | null;
  challenge: Challenge;
  /** Set when feedback arrives for a rep that was already saved. */
  existing?: SavedPracticeAttempt | null;
  isDailyChallenge: boolean;
  isGuestTrial: boolean;
  measuredInsights: FeedbackInsights | null;
  speakingMetrics?: SpeakingMetrics;
  speakingSeconds: number;
  transcript?: string;
  transcriptStatus: TranscriptStatus;
}): Promise<SavedPracticeAttempt> {
  const saved: SavedPracticeAttempt = existing ?? {
    attemptId: createAttemptId(),
    completedAt: new Date().toISOString(),
    dateKey: getTodayKey(),
    isFirstAttemptToday: !getTodayAttempt(getAttempts()),
  };
  const { attemptId, completedAt, dateKey } = saved;
  let hasLocalRecording = false;

  try {
    hasLocalRecording = audioBlob
      ? await saveRecording(attemptId, audioBlob)
      : false;
  } catch {
    // The attempt is still saved without its replay.
    hasLocalRecording = false;
  }

  saveAttempt({
    id: attemptId,
    challengeId: challenge.id,
    prompt: challenge.prompt,
    category: challenge.category,
    completedAt,
    speakingDurationSeconds: speakingSeconds,
    actualDurationSeconds,
    feedback: measuredInsights?.feedback ?? unmeasuredFeedback,
    nextAction: measuredInsights?.nextAction ?? unmeasuredFeedback.nextAction,
    label: measuredInsights?.attemptLabel ?? unmeasuredAttemptLabel,
    hasLocalRecording,
    recordingId: hasLocalRecording ? attemptId : undefined,
    transcript,
    transcriptStatus,
    speakingMetrics,
    isDailyChallenge,
    dailyChallengeDate: isDailyChallenge ? dateKey : undefined,
    source: isDailyChallenge ? "daily" : "practice",
    guestTrial: isGuestTrial || undefined,
  });

  if (isGuestTrial && transcriptStatus === "ready" && transcript?.trim()) {
    markGuestTrialCompleted();
  }

  return saved;
}
