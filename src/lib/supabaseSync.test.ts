// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deletePracticeHistory } from "./practiceHistory";
import { setSupabaseSyncUserId, fetchRemoteAttempts, syncPracticeAttempts } from "./supabaseRemote";
import { syncSignedInUserData } from "./supabaseSync";
import { getAttempts } from "./attemptStorage";
import { defaultUserPreferences, getUserPreferences, saveUserPreferences } from "./userPreferences";
import type { LocalAttempt } from "./types";

const db = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  range: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
  delete: vi.fn(),
}));
const account = vi.hoisted(() => ({ metadata: {} as Record<string, unknown>, updateUser: vi.fn() }));
vi.mock("./recordingStorage", () => ({ clearRecordings: vi.fn(async () => true) }));
vi.mock("./supabaseClient", () => ({ getSupabaseClient: () => ({
  from: () => db,
  auth: {
    getUser: async () => ({ data: { user: { user_metadata: account.metadata } }, error: null }),
    updateUser: account.updateUser,
  },
}) }));

const attempt = {
  id: "attempt-123",
  category: "Think On The Spot",
  completedAt: "2026-12-01T00:00:00Z",
  speakingDurationSeconds: 30,
  prompt: "One idea",
  label: "Done",
  nextAction: "Pause",
  feedback: {},
  hasLocalRecording: true,
} as LocalAttempt;

beforeEach(() => {
  setSupabaseSyncUserId(null);
  localStorage.clear();
  vi.clearAllMocks();
  db.range.mockResolvedValue({ data: [], error: null });
  db.maybeSingle.mockResolvedValue({ data: { display_name: "there" }, error: null });
  db.upsert.mockResolvedValue({ error: null });
  db.delete.mockReturnValue({ eq: async () => ({ error: null }) });
  account.metadata = {};
  account.updateUser.mockImplementation(async ({ data }) => {
    Object.assign(account.metadata, data);
    return { error: null };
  });
});

describe("account sync", () => {
  it("uses three writes for 101 reps, excluding duplicates and guests", async () => {
    const reps = Array.from({ length: 101 }, (_, i) => ({ ...attempt, id: String(i) }));
    await syncPracticeAttempts([...reps, reps[0], { ...attempt, guestTrial: true }], "a");
    expect(db.upsert.mock.calls.map(([rows]) => rows.length)).toEqual([50, 50, 1]);
    expect(db.upsert.mock.calls[0][0][0]).toMatchObject({ user_id: "a", id: "0" });
  });

  it("preserves local replays and retries a failed migration with the same ID", async () => {
    localStorage.setItem("vocali:attempts:v1", JSON.stringify([attempt]));
    setSupabaseSyncUserId("a");
    db.upsert.mockResolvedValueOnce({ error: { message: "offline" } });
    expect((await syncSignedInUserData("a")).ok).toBe(false);
    const [saved] = getAttempts();
    expect(saved.id).toMatch(/^[a-f0-9-]{36}$/);
    expect(saved.recordingId).toBe(attempt.id);
    expect((await syncSignedInUserData("a")).ok).toBe(true);
    expect(db.upsert.mock.calls[1][0][0].id).toBe(saved.id);
    db.range.mockResolvedValueOnce({ data: db.upsert.mock.calls[1][0], error: null });
    await syncSignedInUserData("a");
    expect(db.upsert).toHaveBeenCalledTimes(2);
    expect(getAttempts()[0].recordingId).toBe(attempt.id);
    setSupabaseSyncUserId("b");
    expect(getAttempts()).toEqual([]);
    setSupabaseSyncUserId("a");
    expect(getAttempts()[0].id).toBe(saved.id);
  });

  it("downloads preferences without writing them straight back or leaking late results", async () => {
    setSupabaseSyncUserId("a");
    db.maybeSingle.mockResolvedValue({ data: { display_name: "Anna" }, error: null });
    await syncSignedInUserData("a");
    expect(getUserPreferences().displayName).toBe("Anna");
    const stale = syncSignedInUserData("a");
    setSupabaseSyncUserId("b");
    await stale;
    expect(getUserPreferences()).toEqual(defaultUserPreferences);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("retains offline preference changes until a successful write", async () => {
    setSupabaseSyncUserId("a");
    await syncSignedInUserData("a");
    db.upsert.mockResolvedValueOnce({ error: { message: "offline" } });
    saveUserPreferences({ ...defaultUserPreferences, displayName: "Sam" });
    await syncSignedInUserData("a");
    expect(getUserPreferences().displayName).toBe("Sam");
    expect(db.upsert).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("vocali:pending-preferences:v1:a")).toBeNull();
  });

  it("never sends ambiguous legacy history to a new account", async () => {
    localStorage.setItem("vocali:supabase-migration:v1:a", "true");
    localStorage.setItem("vocali:attempts:v1", JSON.stringify([attempt]));
    setSupabaseSyncUserId("b");
    await syncSignedInUserData("b");
    expect(db.upsert).not.toHaveBeenCalled();
    expect(getAttempts()).toEqual([]);
  });

  it("reads beyond the first page and discards a partial result on failure", async () => {
    db.range.mockResolvedValueOnce({ data: Array(500).fill({}), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    expect(await fetchRemoteAttempts("a")).toEqual({ attempts: [], error: "offline" });
    expect(db.range.mock.calls).toEqual([[0, 499], [500, 999]]);
  });
});

describe("deleting practice history", () => {
  const save = (attempts: LocalAttempt[]) =>
    localStorage.setItem("vocali:attempts:v1:a", JSON.stringify(attempts));

  it("removes the account's attempts and this device's copies", async () => {
    setSupabaseSyncUserId("a");
    save([attempt]);
    expect(await deletePracticeHistory("a")).toBe("deleted");
    expect(db.delete).toHaveBeenCalledOnce();
    expect(getAttempts()).toEqual([]);
  });

  it("keeps everything here when the account copy could not be deleted", async () => {
    setSupabaseSyncUserId("a");
    save([attempt]);
    db.delete.mockReturnValue({ eq: async () => ({ error: { message: "offline" } }) });
    expect(await deletePracticeHistory("a")).toBe("failed");
    expect(getAttempts()).toHaveLength(1);
  });

  it("does not let another device upload deleted attempts, but keeps newer ones", async () => {
    setSupabaseSyncUserId("a");
    account.metadata = { history_cleared_at: "2026-12-10T00:00:00Z" };
    const newer = { ...attempt, id: "newer", completedAt: "2026-12-11T00:00:00Z" };
    save([newer, attempt]);
    expect((await syncSignedInUserData("a")).ok).toBe(true);
    expect(getAttempts().map(({ id }) => id)).toEqual(["newer"]);
    expect(db.upsert.mock.calls.flatMap(([rows]) => rows).map(({ id }) => id)).toEqual(["newer"]);
  });
});
