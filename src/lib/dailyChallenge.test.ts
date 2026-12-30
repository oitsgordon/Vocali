import { describe, expect, it } from "vitest";
import { dailyChallenges } from "@/data/mockChallenges";
import { getFallbackDailyChallenge } from "./dailyChallenge";

describe("daily challenge rotation", () => {
  it("uses every prompt once before any repeats", () => {
    const start = Date.UTC(2027, 0, 20);
    const ids = Array.from({ length: dailyChallenges.length }, (_, day) =>
      getFallbackDailyChallenge(
        new Date(start + day * 86_400_000).toISOString().slice(0, 10),
      ).id,
    );
    expect(new Set(ids).size).toBe(dailyChallenges.length);
  });
});
