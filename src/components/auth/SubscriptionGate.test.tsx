// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { SubscriptionAccessState } from "@/lib/revenueCat";

const mocks = vi.hoisted(() => ({ access: "active" as string, userId: "user-1", replace: vi.fn() }));
const router = { replace: mocks.replace };

vi.mock("next/navigation", () => ({
  usePathname: () => "/practice/session",
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));
vi.mock("@/components/auth/AuthGate", () => ({
  AuthGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/authStore", () => ({ useAuth: () => ({ isReady: true, user: { id: mocks.userId } }) }));
vi.mock("@/lib/revenueCat", () => ({
  useRevenueCat: () => ({}),
  getSubscriptionAccessState: () => mocks.access as SubscriptionAccessState,
}));

import { SubscriptionGate } from "./SubscriptionGate";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.access = "active";
  mocks.userId = "user-1";
});

const gate = () => <SubscriptionGate><p>Rep in progress</p></SubscriptionGate>;

it("keeps the screen when a re-check fails after access was confirmed", () => {
  const { rerender } = render(gate());
  mocks.access = "error";
  rerender(gate());
  expect(screen.getByText("Rep in progress")).toBeTruthy();
});

it("never lets an error grant access that was not confirmed", () => {
  mocks.access = "error";
  render(gate());
  expect(screen.queryByText("Rep in progress")).toBeNull();
});

it("does not carry access over to another account, or past expiry", () => {
  const { rerender } = render(gate());
  mocks.access = "error";
  mocks.userId = "user-2";
  rerender(gate());
  expect(screen.queryByText("Rep in progress")).toBeNull();

  mocks.userId = "user-1";
  mocks.access = "expired_or_missing";
  rerender(gate());
  expect(screen.queryByText("Rep in progress")).toBeNull();
  expect(mocks.replace).toHaveBeenCalledWith(expect.stringContaining("/paywall"));
});
