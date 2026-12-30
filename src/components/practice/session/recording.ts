export const recordingFailedMessage =
  "Recording stopped. Try again.";

export const recordingSaveFailedMessage =
  "Recording didn't save. Try again.";

const recorderMimeTypeCandidates = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/aac",
];

export function logRecordingEvent(message: string, details?: unknown) {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  if (details === undefined) {
    console.info(`[Vocali recording] ${message}`);
    return;
  }

  console.info(`[Vocali recording] ${message}`, details);
}

export function getSupportedRecorderMimeType() {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return undefined;
  }

  return recorderMimeTypeCandidates.find((mimeType) => {
    try {
      return MediaRecorder.isTypeSupported(mimeType);
    } catch {
      return false;
    }
  });
}
