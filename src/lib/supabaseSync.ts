"use client";

import {
  cacheSyncedAttempts,
  dropAttemptsUpTo,
  upgradeAttemptIds,
} from "@/lib/attemptStorage";
import {
  fetchHistoryClearedAt,
  fetchRemoteAttempts,
  fetchRemoteProfile,
  syncPracticeAttempts,
  syncProfilePreferences,
} from "@/lib/supabaseRemote";
import {
  defaultUserPreferences,
  getUserPreferences,
  cacheUserPreferences,
  type UserPreferences,
} from "@/lib/userPreferences";
import { accountKey, isCurrentAccount, migrationKeyPrefix } from "@/lib/accountStorage";

type SyncResult = {
  message: string | null;
  ok: boolean;
};

export async function syncSignedInUserData(userId: string): Promise<SyncResult> {
  if (!isCurrentAccount(userId)) return { ok: false, message: null };
  const localPreferences = getUserPreferences();
  const migrationKey = `${migrationKeyPrefix}${userId}`;
  const hasCompletedMigration = getMigrationComplete(migrationKey);
  const hasLocalPreferences = !arePreferencesEqual(
    localPreferences,
    defaultUserPreferences,
  );

  try {
    // The two reads are independent. Upload only missing local IDs, including
    // attempts whose immediate write failed while the device was offline.
    const [remoteProfileResult, remoteAttemptsResult, historyResult] = await Promise.all([
      fetchRemoteProfile(userId),
      fetchRemoteAttempts(userId),
      fetchHistoryClearedAt(),
    ]);
    if (!isCurrentAccount(userId)) return { ok: false, message: null };
    if (remoteProfileResult.error || remoteAttemptsResult.error || historyResult.error) {
      return { ok: false, message: "Unable to load your synced data. Please retry in a moment." };
    }

    const remote = remoteProfileResult.profile;
    const pendingKey = accountKey("vocali:pending-preferences:v1");
    const pending = window.localStorage.getItem(pendingKey);
    if (arePreferencesEqual(localPreferences, getUserPreferences()) &&
        (!remote || !arePreferencesEqual(localPreferences, remote))) {
      if (!remote || pending || (!hasCompletedMigration && hasLocalPreferences)) {
        const result = await syncProfilePreferences(localPreferences, userId);
        if (!result.ok) {
          return { ok: false, message: "Your profile preferences could not sync yet." };
        }
      } else {
        cacheUserPreferences(remote);
      }
    }

    if (!isCurrentAccount(userId)) return { ok: false, message: null };
    if (pending && pending === window.localStorage.getItem(pendingKey) &&
        arePreferencesEqual(localPreferences, getUserPreferences())) {
      window.localStorage.removeItem(pendingKey);
    }
    // History deleted on another device must not be uploaded again from here.
    if (historyResult.clearedAt) dropAttemptsUpTo(historyResult.clearedAt);
    // A deletion may still be running, so skip old rows that were read before it.
    const clearedTime = Date.parse(historyResult.clearedAt ?? "");
    const remoteAttempts = remoteAttemptsResult.attempts.filter(
      (attempt) => !(Date.parse(attempt.completedAt) <= clearedTime),
    );
    const known = new Set(remoteAttempts.map(attempt => attempt.id));
    const missing = upgradeAttemptIds().filter(attempt => !attempt.guestTrial && !known.has(attempt.id));
    if (missing.length) {
      const result = await syncPracticeAttempts(missing, userId);
      if (!result.ok) {
        return { ok: false, message: "Your progress is still on this device. Please retry sync." };
      }
    }

    if (!isCurrentAccount(userId)) return { ok: false, message: null };
    cacheSyncedAttempts(remoteAttempts);
    setMigrationComplete(migrationKey);

    return { ok: true, message: null };
  } catch {
    return {
      ok: false,
      message:
        "Your account is connected, but progress sync could not finish. Please retry in a moment.",
    };
  }
}

function arePreferencesEqual(
  firstPreferences: UserPreferences,
  secondPreferences: UserPreferences,
) {
  return (
    firstPreferences.dailyGoal === secondPreferences.dailyGoal &&
    firstPreferences.displayName === secondPreferences.displayName &&
    firstPreferences.focusArea === secondPreferences.focusArea
  );
}

function getMigrationComplete(migrationKey: string) {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(migrationKey) === "true";
  } catch {
    return false;
  }
}

function setMigrationComplete(migrationKey: string) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(migrationKey, "true");
  } catch {
    // Migration status is helpful, but sync should keep working without it.
  }
}
