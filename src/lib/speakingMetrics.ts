import type {
  FillerBreakdownItem,
  RepetitionBreakdownItem,
  SpeakingMetrics,
} from "@/lib/types";

type SpokenWord = {
  text: string;
  /** A comma, full stop or dash sits right before or after the word. */
  pauseBefore: boolean;
  pauseAfter: boolean;
};

type FillerRule = {
  phrase: string;
  words: string[];
  /** Decides from the surrounding words whether this use is really a filler. */
  isFiller?: (context: {
    pauseBefore: boolean;
    pauseAfter: boolean;
    previous: string;
    next: string;
  }) => boolean;
};

const hesitations = /^(?:u+m+|u+h+|er+m*)$/;
const emphasisWords = new Set(
  "very really so no yes yeah had that ha bye never much many way far".split(" "),
);
const joiningWords = new Set(["and", "but", "so", "or", "because", "just", ""]);
// "a kind of music", "the same sort of thing": a real noun, not a filler.
const nounLeadIns = new Set(
  "a an the this that what some any every each which one same different right wrong new only another other best favourite favorite of my your his her their our".split(" "),
);
const knowLeadIns = new Set(
  "do did if as that what when how would should let than because".split(" "),
);
const meanLeadIns = new Set("what that if do did when know see".split(" "));

function isFillerWord(word: string) {
  return hesitations.test(word) || ["like", "actually", "basically"].includes(word);
}

// Some words are only fillers in some sentences: "I like football" is not one,
// "it was, like, great" is. When unsure, don't count it.
const fillerRules: FillerRule[] = [
  {
    phrase: "like",
    words: ["like"],
    isFiller: ({ pauseBefore, pauseAfter, previous, next }) =>
      (pauseAfter && (pauseBefore || joiningWords.has(previous))) ||
      isFillerWord(next),
  },
  {
    phrase: "you know",
    words: ["you", "know"],
    isFiller: ({ pauseAfter, previous }) =>
      pauseAfter && !knowLeadIns.has(previous),
  },
  { phrase: "basically", words: ["basically"] },
  {
    phrase: "actually",
    words: ["actually"],
    isFiller: ({ pauseBefore, pauseAfter, previous }) =>
      (pauseBefore && pauseAfter && previous !== "") || isFillerWord(previous),
  },
  {
    phrase: "kind of",
    words: ["kind", "of"],
    isFiller: ({ previous }) => !nounLeadIns.has(previous),
  },
  {
    phrase: "sort of",
    words: ["sort", "of"],
    isFiller: ({ previous }) => !nounLeadIns.has(previous),
  },
  {
    phrase: "I mean",
    words: ["i", "mean"],
    isFiller: ({ previous }) => !meanLeadIns.has(previous),
  },
];

const repeatedPhraseStarts = [
  "i think",
  "i feel",
  "i guess",
  "i mean",
  "the thing is",
];

function getWords(transcript: string) {
  return (
    transcript
      .toLowerCase()
      .match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)?/gu) ?? []
  );
}

function getTopItems<T extends { count: number }>(items: T[], limit: number) {
  return items
    .filter((item) => item.count > 0)
    .sort((first, second) => second.count - first.count)
    .slice(0, limit);
}

function getSpokenWords(transcript: string): SpokenWord[] {
  const matches = Array.from(
    transcript
      .toLowerCase()
      .replaceAll("’", "'")
      .matchAll(/([^\p{L}\p{N}]*)([\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?)/gu),
  );
  const isPause = (gap: string | undefined) => /[,.;:!?…–—-]/.test(gap ?? "");
  const lastMatch = matches[matches.length - 1];
  const ending = lastMatch
    ? transcript.slice(lastMatch.index + lastMatch[0].length)
    : "";

  return matches.map((match, index) => ({
    text: match[2],
    pauseBefore: index === 0 || isPause(match[1]),
    pauseAfter: isPause(matches[index + 1]?.[1] ?? ending),
  }));
}

function getFillerCounts(transcript: string): FillerBreakdownItem[] {
  const spoken = getSpokenWords(transcript);
  const count = (rule: FillerRule) =>
    spoken.filter((first, index) => {
      if (!rule.words.every((word, offset) => spoken[index + offset]?.text === word)) {
        return false;
      }
      const last = spoken[index + rule.words.length - 1];
      return (
        rule.isFiller?.({
          pauseBefore: first.pauseBefore,
          pauseAfter: last.pauseAfter,
          previous: spoken[index - 1]?.text ?? "",
          next: spoken[index + rule.words.length]?.text ?? "",
        }) ?? true
      );
    }).length;

  return [
    { phrase: "um", count: spoken.filter(({ text }) => /^(?:u+m+|er+m+)$/.test(text)).length },
    { phrase: "uh", count: spoken.filter(({ text }) => /^(?:u+h+|er+)$/.test(text)).length },
    ...fillerRules.map((rule) => ({ phrase: rule.phrase, count: count(rule) })),
  ];
}

function getAdjacentRepeatBreakdown(words: string[]) {
  const repeatCounts = new Map<string, number>();

  words.forEach((word, index) => {
    if (index === 0) {
      return;
    }

    // "Very very good" is emphasis, and "um um" already counts as a filler.
    if (
      word !== words[index - 1] ||
      emphasisWords.has(word) ||
      hesitations.test(word)
    ) {
      return;
    }

    const phrase = `${word} ${word}`;
    repeatCounts.set(phrase, (repeatCounts.get(phrase) ?? 0) + 1);
  });

  return Array.from(repeatCounts.entries()).map(
    ([phrase, count]): RepetitionBreakdownItem => ({
      phrase,
      count,
      type: "adjacent_repeat",
    }),
  );
}

/** "I think, I think it's" is a restart. "I think" in two sentences is not. */
function getRepeatedStartBreakdown(words: string[]) {
  const spoken = words.filter((word) => !hesitations.test(word));

  return repeatedPhraseStarts.flatMap((phrase): RepetitionBreakdownItem[] => {
    const parts = phrase.split(" ");
    const startsAt = (index: number) =>
      parts.every((part, offset) => spoken[index + offset] === part);
    const restarts = spoken.filter(
      (_, index) => startsAt(index) && startsAt(index + parts.length),
    ).length;

    return restarts > 0
      ? [{ phrase, count: restarts + 1, type: "repeated_start" }]
      : [];
  });
}

function getRepetitionBreakdown(words: string[]) {
  return getTopItems(
    [...getAdjacentRepeatBreakdown(words), ...getRepeatedStartBreakdown(words)],
    2,
  );
}

function countFillers(fillerCounts: FillerBreakdownItem[]) {
  return fillerCounts.reduce((total, item) => total + item.count, 0);
}

function countRepetition(repetitionBreakdown: RepetitionBreakdownItem[]) {
  return repetitionBreakdown.reduce((total, item) => {
    if (item.type === "repeated_start") {
      return total + Math.max(1, item.count - 1);
    }

    return total + item.count;
  }, 0);
}

function getPaceLabel(wordCount: number, durationSeconds: number, wordsPerMinute: number) {
  if (durationSeconds < 10 || wordCount < 5) {
    return "Short attempt";
  }

  if (wordsPerMinute >= 165) {
    return "A little quick";
  }

  if (wordsPerMinute >= 95 && wordsPerMinute <= 165) {
    return "Steady";
  }

  return "Measured pace";
}

function getFillerLabel(fillerWordCount: number) {
  if (fillerWordCount === 0) {
    return "Few fillers";
  }

  if (fillerWordCount <= 3) {
    return "Some filler words";
  }

  return "A few fillers";
}

function getRepetitionLabel(repetitionCount: number) {
  if (repetitionCount === 0) {
    return "Low repetition";
  }

  if (repetitionCount <= 2) {
    return "Some repetition";
  }

  return "Repeated a few words";
}

export function calculateSpeakingMetrics({
  transcript,
  actualDurationSeconds,
  targetDurationSeconds,
}: {
  transcript: string;
  actualDurationSeconds?: number;
  targetDurationSeconds: number;
}): SpeakingMetrics {
  const words = getWords(transcript);
  const durationSeconds = Math.max(
    1,
    Math.round(actualDurationSeconds ?? targetDurationSeconds),
  );
  const wordCount = words.length;
  const wordsPerMinute = Math.round(wordCount / (durationSeconds / 60));
  const fillerCounts = getFillerCounts(transcript);
  // The total covers every filler; the breakdown only names the top three.
  const fillerBreakdown = getTopItems(fillerCounts, 3);
  const repetitionBreakdown = getRepetitionBreakdown(words);
  const fillerWordCount = countFillers(fillerCounts);
  const repetitionCount = countRepetition(repetitionBreakdown);
  const paceLabel = getPaceLabel(wordCount, durationSeconds, wordsPerMinute);
  const fillerLabel = getFillerLabel(fillerWordCount);
  const repetitionLabel = getRepetitionLabel(repetitionCount);

  return {
    wordCount,
    wordsPerMinute,
    fillerWordCount,
    repetitionCount,
    fillerBreakdown,
    repetitionBreakdown,
    actualDurationSeconds: durationSeconds,
    targetDurationSeconds,
    timeUsedLabel: `You used ${durationSeconds} of ${targetDurationSeconds} seconds.`,
    paceLabel,
    paceNote:
      paceLabel === "Short attempt"
        ? `You spoke ${wordCount} words. Short reps still count, and you can build from here.`
        : `You spoke ${wordCount} words at about ${wordsPerMinute} words per minute.`,
    fillerLabel,
    fillerNote:
      fillerWordCount === 0
        ? "No common filler words stood out in this transcript."
        : `The transcript includes ${fillerWordCount} common filler word${fillerWordCount === 1 ? "" : "s"}. Pauses can do the same job while you think.`,
    repetitionLabel,
    repetitionNote:
      repetitionCount === 0
        ? "No obvious repeated words or phrase starts stood out."
        : `There ${repetitionCount === 1 ? "was" : "were"} ${repetitionCount} simple repetition cue${repetitionCount === 1 ? "" : "s"} while you were thinking.`,
  };
}
