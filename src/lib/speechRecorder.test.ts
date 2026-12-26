import { afterEach, describe, expect, it, vi } from "vitest";
import { createSpeechRecorder, speechAudioBitsPerSecond } from "./speechRecorder";

const stream = {} as MediaStream;

describe("createSpeechRecorder", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("records at a speech bitrate in the supported format", () => {
    const calls: unknown[] = [];
    vi.stubGlobal("MediaRecorder", class {
      constructor(_stream: MediaStream, options: unknown) { calls.push(options); }
    });

    createSpeechRecorder(stream, "audio/mp4");

    expect(calls).toEqual([
      { mimeType: "audio/mp4", audioBitsPerSecond: speechAudioBitsPerSecond },
    ]);
  });

  it("falls back to the browser default when the bitrate is rejected", () => {
    const calls: MediaRecorderOptions[] = [];
    vi.stubGlobal("MediaRecorder", class {
      constructor(_stream: MediaStream, options: MediaRecorderOptions) {
        calls.push(options);
        if (options.audioBitsPerSecond) throw new Error("NotSupportedError");
      }
    });

    expect(createSpeechRecorder(stream, "audio/webm")).toBeDefined();
    expect(calls.at(-1)).toEqual({ mimeType: "audio/webm" });
  });
});
