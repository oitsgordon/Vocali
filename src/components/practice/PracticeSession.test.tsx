// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  timerStyle: "soft" as "soft" | "challenge",
  getUserMedia: vi.fn(),
  renew: vi.fn(),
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
vi.mock("@/lib/authStore", () => ({ closeGuestTrialSession: vi.fn(), signInForGuestTrial: mocks.renew }));
vi.mock("@/lib/supabaseClient", () => ({ getSupabaseClient: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: "guest" } } }) } }) }));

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

vi.mock("@/components/auth/TurnstileChallenge", () => ({
  TurnstileChallenge: ({ onToken }: { onToken: (token: string) => void }) =>
    <button onClick={() => onToken("verified")}>Verify</button>,
}));

it("asks before uploading and lets guests retry the same recording after an outage", async () => {
  localStorage.clear();
  mocks.timerStyle = "soft";
  mocks.renew.mockResolvedValue({ ok: true });
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ error: "Unavailable" }, { status: 502 }))
    .mockResolvedValueOnce(Response.json({ transcriptStatus: "ready", transcript: "I like playing music." }));
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:rep");
  URL.revokeObjectURL = vi.fn();
  vi.stubGlobal("MediaRecorder", class {
    state = "inactive";
    mimeType = "audio/webm";
    ondataavailable?: (event: { data: Blob }) => void;
    onstop?: () => void;
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["rep"]) });
      this.onstop?.();
    }
  });
  render(<PracticeSession isGuestTrial challengeId={mockChallenges[0].id} planningSeconds={15} speakingSeconds={30} />);
  const tap = async (name: RegExp) => act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
  await tap(/Start speaking/);
  await act(async () => { vi.advanceTimersByTime(5000); });
  await tap(/done/i);
  await act(async () => { vi.advanceTimersByTime(2000); });
  expect(screen.getByText(/send this recording to OpenAI/)).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
  await tap(/Allow & send/);
  expect(screen.getByText(/free try is still available/)).toBeTruthy();
  expect(localStorage.getItem("vocali:guest-trial-completed:v1")).toBeNull();
  await tap(/Allow & send/);
  expect(fetchMock).toHaveBeenCalledOnce();
  await tap(/Verify/);
  await tap(/Allow & send/);
  expect(mocks.renew).toHaveBeenCalledWith("verified");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(mocks.getUserMedia).toHaveBeenCalledOnce();
  expect(localStorage.getItem("vocali:guest-trial-completed:v1")).toBe("true");

  // One strength, one tip, and the transcript only when asked for.
  expect(screen.getByText("What worked")).toBeTruthy();
  expect(screen.getByText("For next time")).toBeTruthy();
  const words = screen.getByText("I like playing music.");
  expect(words.parentElement?.hidden).toBe(true);
  await tap(/See transcript/);
  expect(words.parentElement?.hidden).toBe(false);
});

it("turns the mic off if the person leaves while it is still opening", async () => {
  mocks.timerStyle = "soft";
  const stop = vi.fn();
  let openMic: (stream: unknown) => void = () => {};
  mocks.getUserMedia.mockReturnValue(new Promise((resolve) => { openMic = resolve; }));
  renderSession();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Start speaking/ }));
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Back to practice" }));
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Leave attempt" }));
  });
  await act(async () => { openMic({ getTracks: () => [{ stop }] }); });

  expect(stop).toHaveBeenCalledOnce();
  expect(screen.queryByText("Recording starts in...")).toBeNull();
});
