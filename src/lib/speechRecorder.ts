// Speech transcribes well at low bitrates. Without this hint browsers record
// at a music-quality default, which makes every upload larger than needed.
export const speechAudioBitsPerSecond = 48_000;

export function createSpeechRecorder(
  stream: MediaStream,
  mimeType: string | undefined,
) {
  const defaults: MediaRecorderOptions = mimeType ? { mimeType } : {};

  try {
    return new MediaRecorder(stream, {
      ...defaults,
      audioBitsPerSecond: speechAudioBitsPerSecond,
    });
  } catch {
    // Some browsers reject the bitrate hint. Record at their default instead.
    return new MediaRecorder(stream, defaults);
  }
}
