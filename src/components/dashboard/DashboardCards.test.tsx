// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));
vi.mock("@/lib/useLocalAttempts", () => ({
  useLocalAttempts: () => ({ attempts: [], hasLoadedAttempts: true }),
}));

import {
  DailyChallengeHero,
  ProgressPreviewCard,
  RecentFeedbackCard,
  StreakCard,
} from "./DashboardCards";
import { getDailyChallenge } from "@/lib/dailyChallenge";

afterEach(cleanup);

describe("Home cards for a new user", () => {
  it("shows today's actual prompt", async () => {
    render(<DailyChallengeHero />);

    expect(await screen.findByText(getDailyChallenge().prompt)).toBeTruthy();
  });

  it("shows a zero streak with no ticked days", () => {
    const { container } = render(<StreakCard />);

    expect(screen.getByText("0 days")).toBeTruthy();
    expect(container.querySelectorAll("svg.lucide-check")).toHaveLength(0);
  });

  it("shows empty states instead of sample numbers", () => {
    render(
      <>
        <ProgressPreviewCard />
        <RecentFeedbackCard />
      </>,
    );

    expect(screen.getByText("Complete your first prompt to start tracking progress.")).toBeTruthy();
    expect(screen.getByText("No attempts yet")).toBeTruthy();
    expect(screen.queryByText("82")).toBeNull();
    expect(screen.queryByText("Clarity")).toBeNull();
  });
});
