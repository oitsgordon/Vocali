// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ deleteHistory: vi.fn(async () => "deleted"), confirm: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
}));
vi.mock("@/components/auth/AuthGate", () => ({
  AuthGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/authStore", () => ({
  useAuth: () => ({ isReady: true, user: { id: "user-1", email: "sam@example.com" } }),
  deleteAccount: vi.fn(),
}));
vi.mock("@/lib/practiceHistory", () => ({ deletePracticeHistory: mocks.deleteHistory }));
vi.mock("@/lib/recordingStorage", () => ({ clearRecordings: vi.fn(async () => true) }));
vi.mock("@/lib/localDataCleanup", () => ({ clearAllLocalVocaliData: vi.fn() }));
vi.mock("@/lib/supabaseRemote", () => ({ syncProfilePreferences: vi.fn() }));
vi.mock("@/lib/revenueCat", () => ({
  useRevenueCat: () => ({ status: "unavailable" }),
}));

import SettingsPage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("confirm", mocks.confirm);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Settings device data", () => {
  it("confirms in the app instead of a system pop-up", async () => {
    render(<SettingsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Delete practice history" }));

    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(await screen.findByRole("alertdialog", { name: "Delete practice history?" })).toBeTruthy();
    expect(mocks.deleteHistory).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete history" }));

    expect(mocks.deleteHistory).toHaveBeenCalledWith("user-1");
    expect(await screen.findByText("Practice history deleted.")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("does nothing when cancelled", async () => {
    render(<SettingsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Delete practice history" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(mocks.deleteHistory).not.toHaveBeenCalled();
  });
});

it("confirms that preferences were saved", async () => {
  render(<SettingsPage />);
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Sam" } });
  fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));

  expect(await screen.findByText("Preferences saved.")).toBeTruthy();
  expect((screen.getByLabelText("Display name") as HTMLInputElement).value).toBe("Sam");
});
