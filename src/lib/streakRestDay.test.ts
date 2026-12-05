import { describe, expect, it } from "vitest";
import { getStreakStatus } from "./attemptStorage";
import type { LocalAttempt } from "./types";

const today = new Date(2026, 11, 20, 12);

function practisedDaysAgo(...daysAgo: number[]): LocalAttempt[] {
  return daysAgo.map((days) => {
    const date = new Date(today);
    date.setDate(date.getDate() - days);
    return {
      id: `attempt-${days}`,
      prompt: "Prompt",
      category: "Think On The Spot",
      completedAt: date.toISOString(),
      speakingDurationSeconds: 60,
      feedback: {} as LocalAttempt["feedback"],
      nextAction: "",
      label: "",
    };
  });
}

describe("gentle streaks", () => {
  it("counts an unbroken run", () => {
    expect(getStreakStatus(practisedDaysAgo(0, 1, 2), today)).toMatchObject({
      count: 3,
      status: "completed_today",
    });
  });

  it("keeps the streak after missing yesterday, using it as a rest day", () => {
    expect(getStreakStatus(practisedDaysAgo(2, 3, 4), today)).toMatchObject({
      count: 3,
      status: "due_today",
      message: "Rest day used. Practise today to keep it going",
    });
  });

  it("bridges one missed day inside the run without counting it", () => {
    expect(getStreakStatus(practisedDaysAgo(0, 1, 3, 4), today).count).toBe(4);
  });

  it("allows only one rest day per week", () => {
    expect(getStreakStatus(practisedDaysAgo(0, 2, 4, 5), today).count).toBe(2);
  });

  it("allows another rest day a week later", () => {
    expect(
      getStreakStatus(practisedDaysAgo(0, 2, 3, 4, 5, 6, 7, 8, 10), today).count,
    ).toBe(9);
  });

  it("ends the streak after two missed days in a row", () => {
    expect(getStreakStatus(practisedDaysAgo(3, 4), today)).toMatchObject({
      count: 0,
      status: "expired",
    });
  });
});
