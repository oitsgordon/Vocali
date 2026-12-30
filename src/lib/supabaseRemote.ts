"use client";

import { selectAccount } from "@/lib/accountStorage";
import { getSupabaseClient } from "@/lib/supabaseClient";
import type { LocalAttempt, PromptCategory, TranscriptStatus } from "@/lib/types";
import {
  dailyGoalOptions,
  defaultUserPreferences,
  focusAreaOptions,
  type UserPreferences,
} from "@/lib/userPreferences";

type RemoteProfileRow = Record<string, unknown>;
type RemoteAttemptRow = Record<string, unknown>;

let activeUserId: string | null = null;

export function setSupabaseSyncUserId(userId: string | null) {
  activeUserId = userId;
  selectAccount(userId);
}

export async function syncProfilePreferences(
  preferences: UserPreferences,
  userId = activeUserId,
) {
  const supabase = getSupabaseClient();

  if (!supabase || !userId) {
    return { ok: false, error: "Sign in to sync profile preferences." };
  }

  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    display_name: preferences.displayName,
    focus_area: preferences.focusArea,
    daily_goal: preferences.dailyGoal,
  });

  return error
    ? { ok: false, error: error.message }
    : { ok: true, error: null };
}

export async function fetchRemoteProfile(userId = activeUserId) {
  const supabase = getSupabaseClient();

  if (!supabase || !userId) {
    return { profile: null, error: "Sign in to load profile preferences." };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("display_name,focus_area,daily_goal")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    return { profile: null, error: error.message };
  }

  return { profile: mapRemoteProfile(data), error: null };
}

export async function syncPracticeAttempt(
  attempt: LocalAttempt,
  userId = activeUserId,
) {
  return syncPracticeAttempts([attempt], userId);
}

export async function syncPracticeAttempts(
  attempts: LocalAttempt[],
  userId = activeUserId,
) {
  const unique = new Map(attempts.filter(a => !a.guestTrial).map(a => [a.id, a]));
  if (!unique.size) return { ok: true, error: null };

  const supabase = getSupabaseClient();
  if (!supabase || !userId) {
    return { ok: false, error: "Sign in to sync practice attempts." };
  }

  // Keep requests bounded even when migrating a large offline history.
  const pending = Array.from(unique.values());
  const batchSize = 50;
  for (let start = 0; start < pending.length; start += batchSize) {
    const rows = pending.slice(start, start + batchSize).map(attempt => ({
      id: attempt.id,
      user_id: userId,
      challenge_id: attempt.challengeId ?? null,
      prompt: attempt.prompt,
      category: attempt.category,
      completed_at: attempt.completedAt,
      speaking_duration_seconds: attempt.speakingDurationSeconds,
      actual_duration_seconds: attempt.actualDurationSeconds ?? null,
      feedback: attempt.feedback,
      next_action: attempt.nextAction,
      label: attempt.label,
      transcript: attempt.transcript ?? null,
      transcript_status: attempt.transcriptStatus ?? "not_started",
      speaking_metrics: attempt.speakingMetrics ?? null,
      is_daily_challenge: attempt.isDailyChallenge ?? false,
      daily_challenge_date: attempt.dailyChallengeDate ?? null,
      source: attempt.source ?? "practice",
    }));
    const { error } = await supabase.from("practice_attempts")
      .upsert(rows, { onConflict: "id" });
    if (error) return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

const historyClearedKey = "history_cleared_at";

/**
 * Deletes all of the account's attempts. The time is kept on the account so
 * the person's other devices drop their old copies instead of uploading them.
 */
export async function deleteRemoteAttempts(userId: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false };

  const { error: markError } = await supabase.auth.updateUser({
    data: { [historyClearedKey]: new Date().toISOString() },
  });
  if (markError) return { ok: false };

  const { error } = await supabase
    .from("practice_attempts")
    .delete()
    .eq("user_id", userId);
  return { ok: !error };
}

/** When the account's history was last deleted, or null if it never was. */
export async function fetchHistoryClearedAt() {
  const supabase = getSupabaseClient();
  if (!supabase) return { clearedAt: null, error: "Sign in to load attempts." };

  const { data, error } = await supabase.auth.getUser();
  if (error) return { clearedAt: null, error: error.message };
  const value: unknown = data.user.user_metadata?.[historyClearedKey];
  return { clearedAt: typeof value === "string" ? value : null, error: null };
}

export async function fetchRemoteAttempts(userId = activeUserId) {
  const supabase = getSupabaseClient();

  if (!supabase || !userId) {
    return { attempts: [] as LocalAttempt[], error: "Sign in to load attempts." };
  }

  const attempts: LocalAttempt[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("practice_attempts")
      .select("id,challenge_id,prompt,category,completed_at,speaking_duration_seconds,actual_duration_seconds,feedback,next_action,label,transcript,transcript_status,speaking_metrics,is_daily_challenge,daily_challenge_date,source")
      .eq("user_id", userId)
      .order("completed_at", { ascending: false })
      .order("id")
      .range(offset, offset + pageSize - 1);

    if (error) return { attempts: [], error: error.message };
    attempts.push(...data.map(mapRemoteAttempt).filter(isLocalAttempt));
    if (data.length < pageSize) return { attempts, error: null };
  }
}

function mapRemoteProfile(row: RemoteProfileRow | null): UserPreferences | null {
  if (!row) {
    return null;
  }

  const focusArea = focusAreaOptions.includes(row.focus_area as never)
    ? row.focus_area
    : defaultUserPreferences.focusArea;
  const dailyGoal = dailyGoalOptions.includes(row.daily_goal as never)
    ? row.daily_goal
    : defaultUserPreferences.dailyGoal;
  const displayName =
    typeof row.display_name === "string" && row.display_name.trim()
      ? row.display_name.trim()
      : defaultUserPreferences.displayName;

  return {
    dailyGoal,
    displayName,
    focusArea,
  } as UserPreferences;
}

function mapRemoteAttempt(row: RemoteAttemptRow): LocalAttempt | null {
  if (
    typeof row.id !== "string" ||
    typeof row.prompt !== "string" ||
    typeof row.category !== "string" ||
    typeof row.completed_at !== "string" ||
    typeof row.speaking_duration_seconds !== "number" ||
    typeof row.next_action !== "string" ||
    typeof row.label !== "string" ||
    !isRecord(row.feedback)
  ) {
    return null;
  }

  return {
    id: row.id,
    challengeId:
      typeof row.challenge_id === "string" ? row.challenge_id : undefined,
    prompt: row.prompt,
    category: row.category as PromptCategory,
    completedAt: row.completed_at,
    speakingDurationSeconds: row.speaking_duration_seconds,
    actualDurationSeconds:
      typeof row.actual_duration_seconds === "number"
        ? row.actual_duration_seconds
        : undefined,
    feedback: row.feedback as LocalAttempt["feedback"],
    nextAction: row.next_action,
    label: row.label,
    transcript: typeof row.transcript === "string" ? row.transcript : undefined,
    transcriptStatus: isTranscriptStatus(row.transcript_status)
      ? row.transcript_status
      : undefined,
    speakingMetrics: isRecord(row.speaking_metrics)
      ? (row.speaking_metrics as LocalAttempt["speakingMetrics"])
      : undefined,
    isDailyChallenge:
      typeof row.is_daily_challenge === "boolean"
        ? row.is_daily_challenge
        : undefined,
    dailyChallengeDate:
      typeof row.daily_challenge_date === "string"
        ? row.daily_challenge_date
        : undefined,
    source: row.source === "daily" ? "daily" : "practice",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLocalAttempt(value: LocalAttempt | null): value is LocalAttempt {
  return value !== null;
}

function isTranscriptStatus(value: unknown): value is TranscriptStatus {
  return (
    value === "not_started" ||
    value === "processing" ||
    value === "ready" ||
    value === "failed"
  );
}
