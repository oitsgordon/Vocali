import type { FeedbackResult, FeedbackSignal, SpeakingMetrics } from "@/lib/types";

export type MeasuredFeedbackRow = {
  signal: FeedbackSignal;
  title: "Filler words" | "Restarts" | "Pace" | "Answer depth";
  type: "filler" | "repetition" | "pace" | "answerDepth";
};

export type FeedbackInsights = {
  attemptLabel: string;
  feedback: FeedbackResult;
  feedbackRows: MeasuredFeedbackRow[];
  /** The one thing to try next. */
  nextAction: string;
  /** The best thing about this answer that the numbers can back up. */
  strength: string;
  timeUsedContext: string;
};

function getDurationMinutes(metrics: SpeakingMetrics) {
  return Math.max(metrics.actualDurationSeconds / 60, 1 / 60);
}

function getFillerRate(metrics: SpeakingMetrics) {
  // One "um" in a five second answer is not a habit, so short answers are
  // rated as if they lasted half a minute.
  return metrics.fillerWordCount / Math.max(getDurationMinutes(metrics), 0.5);
}

function getTimeRatio(metrics: SpeakingMetrics) {
  if (metrics.targetDurationSeconds <= 0) {
    return 0;
  }

  return metrics.actualDurationSeconds / metrics.targetDurationSeconds;
}

function countWords(count: number) {
  return `${count} ${count === 1 ? "word" : "words"}`;
}

/** Too little speech to judge pace, so no words-per-minute is shown either. */
export function isShortAnswer(metrics: SpeakingMetrics) {
  return metrics.actualDurationSeconds < 10 || metrics.wordCount < 5;
}

function getAnswerDepthSignal(metrics: SpeakingMetrics): FeedbackSignal {
  const durationScale = Math.max(metrics.targetDurationSeconds / 60, 0.5);
  const spoke = `You spoke ${countWords(metrics.wordCount)}.`;

  if (metrics.wordCount < 25 * durationScale) {
    return { label: "Very brief", note: `${spoke} One reason or example would round it out.` };
  }

  if (metrics.wordCount < 60 * durationScale) {
    return { label: "Simple answer", note: `${spoke} There was room for one more detail.` };
  }

  if (metrics.wordCount < 130 * durationScale) {
    return { label: "Developed answer", note: `${spoke} That's enough for a point and a detail.` };
  }

  return { label: "Detailed answer", note: `${spoke} That's a full answer.` };
}

function getPaceSignal(metrics: SpeakingMetrics): FeedbackSignal {
  if (isShortAnswer(metrics)) {
    return { label: "Too short to tell", note: "Pace shows up once an answer runs past ten seconds." };
  }

  const pace = `About ${metrics.wordsPerMinute} words a minute.`;

  if (metrics.wordsPerMinute < 90) {
    return { label: "Unhurried", note: `${pace} Pausing to think is fine.` };
  }

  if (metrics.wordsPerMinute <= 160) {
    return { label: "Steady pace", note: `${pace} That's easy to follow.` };
  }

  if (metrics.wordsPerMinute <= 190) {
    return { label: "A little quick", note: `${pace} A pause between ideas helps people keep up.` };
  }

  return { label: "Very quick", note: `${pace} That's hard to follow for long.` };
}

function getFillerSignal(metrics: SpeakingMetrics): FeedbackSignal {
  const fillersPerMinute = getFillerRate(metrics);
  const count = `${metrics.fillerWordCount} filler${metrics.fillerWordCount === 1 ? "" : "s"}`;

  if (metrics.fillerWordCount === 0) {
    return { label: "No fillers", note: "None showed up in your transcript." };
  }

  if (fillersPerMinute <= 3) {
    return { label: "Some fillers", note: `${count}. That's normal in everyday speech.` };
  }

  if (fillersPerMinute <= 7) {
    return { label: "Noticeable fillers", note: `${count}. A short pause does the same job.` };
  }

  return { label: "Frequent fillers", note: `${count}. A short pause does the same job.` };
}

function getRepetitionSignal(metrics: SpeakingMetrics): FeedbackSignal {
  if (metrics.repetitionCount === 0) {
    return { label: "No restarts", note: "You kept moving forward." };
  }

  if (metrics.repetitionCount <= 2) {
    return { label: "Some restarts", note: "You restarted once or twice. Most people do." };
  }

  return { label: "Several restarts", note: "You restarted a few times while finding the words." };
}

// For answers with nothing to fix. The word count picks one, so the same rep
// always shows the same tip.
const stretchTips = [
  "Say your main point in the first sentence.",
  "Add one specific detail, like a name or a place.",
  "Finish on your main point, then stop.",
];

function getNextAction(metrics: SpeakingMetrics) {
  if (isShortAnswer(metrics)) {
    return "Add one reason or example.";
  }

  if (getFillerRate(metrics) > 3) {
    const topFiller = metrics.fillerBreakdown?.[0]?.phrase;
    return topFiller
      ? `Swap one “${topFiller}” for a short pause.`
      : "Swap one filler word for a short pause.";
  }

  if (metrics.repetitionCount >= 3) {
    return "Finish the sentence you're in, even if it isn't perfect.";
  }

  if (metrics.wordsPerMinute > 160) {
    return "Pause after your first sentence.";
  }

  const depth = getAnswerDepthSignal(metrics).label;
  if (depth === "Very brief") return "Add one reason or example.";
  if (depth === "Simple answer") return "Add one more detail.";

  return stretchTips[metrics.wordCount % stretchTips.length];
}

function getStrength(metrics: SpeakingMetrics) {
  if (isShortAnswer(metrics)) {
    return "You answered out loud. Starting is the hard part.";
  }

  const depth = getAnswerDepthSignal(metrics).label;
  const isFull = depth === "Developed answer" || depth === "Detailed answer";
  const isSteady = metrics.wordsPerMinute >= 90 && metrics.wordsPerMinute <= 160;

  if (isFull && isSteady) return "You gave a full answer at an easy pace.";
  if (isFull) return "You had plenty to say.";
  if (getTimeRatio(metrics) >= 0.85) return "You stayed with it for the full time.";
  if (metrics.fillerWordCount === 0) return "You got through it without a filler word.";
  if (isSteady) return "You kept an easy pace.";
  return `You kept going for ${metrics.actualDurationSeconds} seconds.`;
}

function getAttemptLabel(metrics: SpeakingMetrics) {
  if (isShortAnswer(metrics)) return "Short answer";

  const filler = getFillerSignal(metrics).label;
  if (getFillerRate(metrics) > 3) return filler;
  if (metrics.repetitionCount >= 3) return getRepetitionSignal(metrics).label;

  const depth = getAnswerDepthSignal(metrics).label;
  const pace = getPaceSignal(metrics).label;
  if (metrics.wordsPerMinute > 160 || depth === "Very brief") {
    return metrics.wordsPerMinute > 160 ? pace : depth;
  }

  return depth === "Simple answer" ? pace : depth;
}

function getTimeUsedContext(metrics: SpeakingMetrics) {
  return `You used ${metrics.actualDurationSeconds} of ${metrics.targetDurationSeconds} seconds.`;
}

export function getFeedbackInsights(metrics: SpeakingMetrics): FeedbackInsights {
  const pace = getPaceSignal(metrics);
  const fillerWords = getFillerSignal(metrics);
  const repetition = getRepetitionSignal(metrics);
  const answerDepth = getAnswerDepthSignal(metrics);
  const nextAction = getNextAction(metrics);

  return {
    attemptLabel: getAttemptLabel(metrics),
    feedback: {
      pace,
      fillerWords,
      repetition,
      clarity: {
        label: "Not measured",
        note: "Vocali has not measured semantic clarity for this attempt yet.",
      },
      structure: {
        label: "Not measured",
        note: "Vocali has not measured answer structure for this attempt yet.",
      },
      nextAction,
    },
    feedbackRows: [
      { title: "Filler words", type: "filler", signal: fillerWords },
      { title: "Restarts", type: "repetition", signal: repetition },
      { title: "Pace", type: "pace", signal: pace },
      { title: "Answer depth", type: "answerDepth", signal: answerDepth },
    ],
    nextAction,
    strength: getStrength(metrics),
    timeUsedContext: getTimeUsedContext(metrics),
  };
}

const notMeasuredNote =
  "No transcript came through for this rep, so Vocali did not measure it.";

export const unmeasuredFeedback: FeedbackResult = {
  pace: { label: "Not measured", note: notMeasuredNote },
  fillerWords: { label: "Not measured", note: notMeasuredNote },
  repetition: { label: "Not measured", note: notMeasuredNote },
  clarity: { label: "Not measured", note: notMeasuredNote },
  structure: { label: "Not measured", note: notMeasuredNote },
  nextAction: "Try another prompt whenever you're ready.",
};

export const unmeasuredAttemptLabel = "Not measured";
