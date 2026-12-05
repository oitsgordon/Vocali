// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  timerStyle: "soft" as "soft" | "challenge",
  getUserMedia: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));
vi.mock("@/components/brand/Mascot", () => ({ Mascot: () => null }));
vi.mock("@/components/brand/Celebration", () => ({ Celebration: () => null }));
vi.mock("@/components/brand/VocaliLogo", () => ({ VocaliLogo: () => null }));
vi.mock("@/lib/timerStyle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/timerStyle")>()),
  useTimerStyle: () => mocks.timerStyle,
}));
vi.mock("@/lib/authStore", () => ({ closeGuestTrialSession: vi.fn() }));
vi.mock("@/lib/supabaseClient", () => ({ getSupabaseClient: () => null }));

import { PracticeSession } from "./PracticeSession";
import { mockChallenges } from "@/data/mockChallenges";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(Date.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => window.clearTimeout(id));
  mocks.getUserMedia.mockReset();
  mocks.getUserMedia.mockResolvedValue({ getTracks: () => [] });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: mocks.getUserMedia },
  });
  vi.stubGlobal("MediaRecorder", class {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderSession() {
  return render(
    <PracticeSession
      challengeId={mockChallenges[0].id}
      planningSeconds={15}
      speakingSeconds={30}
    />,
  );
}

describe("planning time running out", () => {
  it("waits for a tap in calm mode instead of starting the mic", async () => {
    mocks.timerStyle = "soft";
    renderSession();

    await act(async () => {
      vi.advanceTimersByTime(17_000);
    });

    expect(screen.getByText("Ready when you are")).toBeTruthy();
    expect(mocks.getUserMedia).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Start speaking/ }));
    });

    expect(mocks.getUserMedia).toHaveBeenCalledOnce();
  });

  it("moves straight on to recording in challenge mode", async () => {
    mocks.timerStyle = "challenge";
    renderSession();

    await act(async () => {
      vi.advanceTimersByTime(17_000);
    });

    expect(mocks.getUserMedia).toHaveBeenCalledOnce();
  });
});
