import { clearAttempts } from "@/lib/attemptStorage";
import { clearRecordings } from "@/lib/recordingStorage";
import { deleteRemoteAttempts } from "@/lib/supabaseRemote";

export type DeleteHistoryResult = "deleted" | "deleted_replays_left" | "failed";

/**
 * Deletes every attempt from the account and this device. The account goes
 * first: if that fails, nothing is removed here either, so the history never
 * looks deleted while a copy is still online.
 */
export async function deletePracticeHistory(
  userId: string | null,
): Promise<DeleteHistoryResult> {
  if (userId) {
    const { ok } = await deleteRemoteAttempts(userId).catch(() => ({ ok: false }));
    if (!ok) return "failed";
  }

  clearAttempts();
  return (await clearRecordings()) ? "deleted" : "deleted_replays_left";
}
