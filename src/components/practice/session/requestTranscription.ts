import { getSupabaseClient } from "@/lib/supabaseClient";
import { signInForGuestTrial } from "@/lib/authStore";

export const transcriptionFallbackMessage =
  "No transcript this time. Your rep is still saved.";

const transcriptionTimeoutMs = 45_000;

export async function requestTranscription(audioBlob: Blob, retryToken: string | null): Promise<{
  transcript: string;
  transcriptStatus: "ready" | "failed";
  error?: string;
  renew?: boolean;
}> {
  if (retryToken) {
    const session = await signInForGuestTrial(retryToken);
    if (!session.ok) {
      return { transcript: "", transcriptStatus: "failed", renew: true, error: session.error ?? undefined };
    }
  }
  const supabase = getSupabaseClient();
  const { data: sessionData } = supabase
    ? await supabase.auth.getSession()
    : { data: { session: null } };
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    return {
      transcript: "",
      transcriptStatus: "failed" as const,
      error: "Please sign in again before transcribing.",
      renew: true,
    };
  }

  const formData = new FormData();
  const recordingType = audioBlob.type || "audio/webm";
  const extension = recordingType.includes("mp4")
    ? "mp4"
    : recordingType.includes("wav")
      ? "wav"
      : "webm";

  formData.append(
    "audio",
    new File([audioBlob], `vocali-recording.${extension}`, {
      type: recordingType,
    }),
  );

  const abortController = new AbortController();
  const timeoutId = window.setTimeout(
    () => abortController.abort(),
    transcriptionTimeoutMs,
  );

  try {
    const response = await fetch("/api/transcribe", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
      signal: abortController.signal,
    });
    const data = (await response.json()) as {
      transcript?: unknown;
      transcriptStatus?: unknown;
      error?: unknown;
    };

    if (
      response.ok &&
      data.transcriptStatus === "ready" &&
      typeof data.transcript === "string" && data.transcript.trim()
    ) {
      return {
        transcript: data.transcript,
        transcriptStatus: "ready" as const,
      };
    }

    return {
      transcript: "",
      transcriptStatus: "failed" as const,
      renew: [401, 429, 502, 504].includes(response.status),
      error:
        typeof data.error === "string"
          ? data.error
          : transcriptionFallbackMessage,
    };
  } catch {
    return {
      transcript: "",
      transcriptStatus: "failed" as const,
      error: transcriptionFallbackMessage,
      renew: true,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
