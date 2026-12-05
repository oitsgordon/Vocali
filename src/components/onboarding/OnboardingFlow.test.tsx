// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  auth: { isReady: true, user: null as null | { id: string; is_anonymous?: boolean } },
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));
vi.mock("@/components/brand/VocaliLogo", () => ({ VocaliLogo: () => null }));
vi.mock("@/components/brand/Mascot", () => ({ Mascot: () => null }));
vi.mock("@/components/auth/TurnstileChallenge", () => ({ TurnstileChallenge: () => null }));
vi.mock("@/lib/authStore", () => ({
  useAuth: () => mocks.auth,
  signInForGuestTrial: vi.fn(),
}));

import { OnboardingFlow } from "./OnboardingFlow";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth = { isReady: true, user: null };
});
afterEach(cleanup);

describe("OnboardingFlow entry", () => {
  it("shows the welcome screen to people who are signed out", () => {
    render(<OnboardingFlow />);

    expect(screen.getByRole("button", { name: "Get started" })).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("sends signed-in people straight to Home", () => {
    mocks.auth = { isReady: true, user: { id: "user-1", is_anonymous: false } };

    render(<OnboardingFlow />);

    expect(mocks.replace).toHaveBeenCalledWith("/home");
    expect(screen.queryByRole("button", { name: "Get started" })).toBeNull();
  });

  it("keeps guests on the welcome flow", () => {
    mocks.auth = { isReady: true, user: { id: "guest-1", is_anonymous: true } };

    render(<OnboardingFlow />);

    expect(screen.getByRole("button", { name: "Get started" })).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("waits for the session check before showing the welcome screen", () => {
    mocks.auth = { isReady: false, user: null };

    render(<OnboardingFlow />);

    expect(screen.getByRole("status", { name: "Opening Vocali" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Get started" })).toBeNull();
  });
});
