import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Challenge, LocalAttempt } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  attempts: [] as LocalAttempt[],
  saveAttempt: vi.fn(),
  saveRecording: vi.fn(async () => true),
  markGuestTrialCompleted: vi.fn(),
}));

vi.mock("@/lib/attemptStorage", () => ({
  getAttempts: () => mocks.attempts,
  getTodayAttempt: (attempts: LocalAttempt[]) => attempts[0] ?? null,
  saveAttempt: mocks.saveAttempt,
}));
vi.mock("@/lib/dailyChallenge", () => ({ getTodayKey: () => "2026-12-05" }));
vi.mock("@/lib/recordingStorage", () => ({ saveRecording: mocks.saveRecording }));
vi.mock("@/lib/guestTrial", () => ({
  markGuestTrialCompleted: mocks.markGuestTrialCompleted,
}));

import { unmeasuredAttemptLabel, unmeasuredFeedback } from "./feedbackInsights";
import { persistPracticeAttempt } from "./practiceAttempt";

const challenge: Challenge = {
  id: "challenge-1",
  type: "random_topic",
  category: "Think On The Spot",
  title: "Think On The Spot",
  prompt: "What would you do with an extra free hour?",
  prepTimeSeconds: 30,
  responseTimeSeconds: 60,
  difficulty: "Beginner",
  tags: [],
};

function baseInput() {
  return {
    audioBlob: new Blob(["audio"], { type: "audio/webm" }),
    challenge,
    isDailyChallenge: false,
    isGuestTrial: false,
    measuredInsights: null,
    speakingSeconds: 60,
    transcriptStatus: "failed" as const,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.attempts = [];
  mocks.saveRecording.mockResolvedValue(true);
});

describe("persistPracticeAttempt", () => {
  it("saves an unmeasured rep without inventing feedback", async () => {
    await persistPracticeAttempt(baseInput());

    const saved = mocks.saveAttempt.mock.calls[0][0] as LocalAttempt;
    expect(saved.feedback).toEqual(unmeasuredFeedback);
    expect(saved.label).toBe(unmeasuredAttemptLabel);
    expect(saved.nextAction).toBe(unmeasuredFeedback.nextAction);
    expect(saved.hasLocalRecording).toBe(true);
    expect(saved.recordingId).toBe(saved.id);
  });

  it("reports the first rep of the day so the streak screen can show", async () => {
    const result = await persistPracticeAttempt(baseInput());

    expect(result.isFirstAttemptToday).toBe(true);
    expect(result.dateKey).toBe("2026-12-05");
  });

  it("does not repeat the streak screen after an earlier rep today", async () => {
    mocks.attempts = [{ id: "earlier" } as LocalAttempt];

    const result = await persistPracticeAttempt(baseInput());

    expect(result.isFirstAttemptToday).toBe(false);
  });

  it("still saves the rep when the replay cannot be stored", async () => {
    mocks.saveRecording.mockRejectedValueOnce(new Error("IndexedDB blocked"));

    await persistPracticeAttempt(baseInput());

    const saved = mocks.saveAttempt.mock.calls[0][0] as LocalAttempt;
    expect(saved.hasLocalRecording).toBe(false);
    expect(saved.recordingId).toBeUndefined();
  });

  it("does not use the guest trial on a failed transcript", async () => {
    await persistPracticeAttempt({ ...baseInput(), isGuestTrial: true });

    const saved = mocks.saveAttempt.mock.calls[0][0] as LocalAttempt;
    expect(saved.guestTrial).toBe(true);
    expect(mocks.markGuestTrialCompleted).not.toHaveBeenCalled();
  });

  it("saves a completed guest rep with a UUID", async () => {
    const result = await persistPracticeAttempt({
      ...baseInput(), isGuestTrial: true, transcriptStatus: "ready", transcript: "Hello",
    });
    expect(result.attemptId).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    expect(mocks.markGuestTrialCompleted).toHaveBeenCalledOnce();
  });

  it("adds late feedback to the same rep instead of saving a second one", async () => {
    const first = await persistPracticeAttempt(baseInput());
    mocks.attempts = [{ id: first.attemptId } as LocalAttempt];

    const second = await persistPracticeAttempt({
      ...baseInput(), existing: first, transcriptStatus: "ready", transcript: "Hello",
    });

    expect(second).toEqual(first);
    const [before, after] = mocks.saveAttempt.mock.calls.map(([attempt]) => attempt as LocalAttempt);
    expect(after.id).toBe(before.id);
    expect(after.completedAt).toBe(before.completedAt);
    expect(after.transcript).toBe("Hello");
  });

  it("tags daily challenge reps with today's date", async () => {
    await persistPracticeAttempt({ ...baseInput(), isDailyChallenge: true });

    const saved = mocks.saveAttempt.mock.calls[0][0] as LocalAttempt;
    expect(saved.source).toBe("daily");
    expect(saved.dailyChallengeDate).toBe("2026-12-05");
  });
});
