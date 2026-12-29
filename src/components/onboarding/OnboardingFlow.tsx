"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2, Mic } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { VocaliLogo } from "@/components/brand/VocaliLogo";
import { TurnstileChallenge } from "@/components/auth/TurnstileChallenge";
import { signInForGuestTrial, useAuth } from "@/lib/authStore";
import { hasCompletedGuestTrial, isAnonymousUser } from "@/lib/guestTrial";
import {
  getMicrophoneAccessHelp,
  requestMicrophoneAccess,
  type MicrophoneAccessResult,
} from "@/lib/microphoneAccess";
import {
  getUserPreferences,
  saveUserPreferences,
  type FocusArea,
} from "@/lib/userPreferences";
import { haptic } from "@/lib/nativeFeel";
import { navForward } from "@/components/layout/PageTransition";

// "What feels hard?" answers, each mapped to the focus area stored in the
// profile, so prompts and Profile can use it later.
export const hardestThingOptions: ReadonlyArray<{
  label: string;
  focus: FocusArea;
}> = [
  { label: "My mind goes blank when I'm put on the spot", focus: "Thinking on the spot" },
  { label: "Small talk and meeting new people", focus: "Social situations" },
  { label: "Getting my point across clearly", focus: "Explaining ideas clearly" },
  { label: "Sounding natural instead of stiff", focus: "Speaking more naturally" },
  { label: "Interviews and being put to the test", focus: "Interview practice" },
];

const focusQuickRepPrompts: Record<
  FocusArea,
  {
    challengeId: string;
    prompt: string;
  }
> = {
  "Speaking more naturally": {
    challengeId: "onboarding-speaking-natural",
    prompt: "What is something you enjoy talking about?",
  },
  "Thinking on the spot": {
    challengeId: "onboarding-thinking-spot",
    prompt: "What would you do with an extra free hour today?",
  },
  "Explaining ideas clearly": {
    challengeId: "onboarding-explain-idea",
    prompt: "Explain one app, game, or tool you like using.",
  },
  "Social situations": {
    challengeId: "onboarding-social-situations",
    prompt: "What is a simple way to start a conversation with someone new?",
  },
  "Interview practice": {
    challengeId: "onboarding-interview-practice",
    prompt: "Tell me one thing you are good at.",
  },
};

const stepCount = 4;

export function OnboardingFlow() {
  const auth = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [selectedFocus, setSelectedFocus] = useState<FocusArea>(
    hardestThingOptions[0].focus,
  );
  const [micStatus, setMicStatus] = useState<
    MicrophoneAccessResult | "idle" | "asking"
  >("idle");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [isStartingGuestRep, setIsStartingGuestRep] = useState(false);
  const paywallDestination = "/paywall?from=onboarding&redirect=%2Fhome";
  const hasPermanentUser = Boolean(auth.user && !isAnonymousUser(auth.user));

  // Signed-in people opening the app go straight to Home instead of the
  // welcome screen. Home sends anyone without access on to the paywall.
  useEffect(() => {
    if (auth.isReady && hasPermanentUser) {
      router.replace("/home");
    }
  }, [auth.isReady, hasPermanentUser, router]);

  const updateCaptchaToken = useCallback((token: string | null) => {
    setCaptchaToken(token);
  }, []);

  const updateGuestError = useCallback((message: string | null) => {
    setGuestError(message);
  }, []);

  function saveOnboardingChoices() {
    try {
      window.localStorage.setItem(
        "vocali:onboarding",
        JSON.stringify({
          focus: selectedFocus,
          completedAt: new Date().toISOString(),
        }),
      );
    } catch {
      // Safari private mode can block storage; onboarding should still continue.
    }

    saveUserPreferences({ ...getUserPreferences(), focusArea: selectedFocus });
  }

  async function askForMicrophone() {
    setMicStatus("asking");
    const result = await requestMicrophoneAccess();
    setMicStatus(result);

    if (result === "granted") {
      setStep(3);
    }
  }

  function finishOnboarding() {
    saveOnboardingChoices();
    if (auth.user && !isAnonymousUser(auth.user)) {
      router.push(paywallDestination, { transitionTypes: navForward });
      return;
    }
    router.push(
      `/login?${new URLSearchParams({ mode: "signup", redirect: paywallDestination })}`,
      { transitionTypes: navForward },
    );
  }

  async function startQuickRep() {
    saveOnboardingChoices();
    setGuestError(null);

    if (auth.user && !isAnonymousUser(auth.user)) {
      router.push(paywallDestination, { transitionTypes: navForward });
      return;
    }

    if (hasCompletedGuestTrial()) {
      router.push(
        `/login?${new URLSearchParams({ mode: "signup", redirect: paywallDestination })}`,
        { transitionTypes: navForward },
      );
      return;
    }

    if (!isAnonymousUser(auth.user)) {
      if (!captchaToken) {
        setGuestError("Still getting ready. Try again in a moment.");
        return;
      }

      setIsStartingGuestRep(true);
      const result = await signInForGuestTrial(captchaToken);
      setIsStartingGuestRep(false);

      if (!result.ok) {
        setCaptchaToken(null);
        setGuestError(result.error);
        return;
      }
    }

    const quickRep = focusQuickRepPrompts[selectedFocus];
    const params = new URLSearchParams({
      challenge: quickRep.challengeId,
      plan: "15",
      speak: "30",
      source: "onboarding",
    });

    router.push(`/practice/session?${params.toString()}`, { transitionTypes: navForward });
  }

  if (!auth.isReady || hasPermanentUser) {
    return (
      <section
        role="status"
        aria-label="Opening Vocali"
        className="flex min-h-dvh flex-col items-center justify-center gap-6 sm:min-h-[860px]"
      >
        <VocaliLogo size="sm" />
        <Mascot mood="idle" size="8rem" />
      </section>
    );
  }

  return (
    <section
      className={`vocali-safe-top vocali-safe-top-loose vocali-safe-bottom flex min-h-dvh flex-col px-7 pb-7 pt-10 sm:min-h-[860px] sm:pt-12 ${
        step === 0 ? "vocali-onboarding-welcome-screen" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <VocaliLogo size="sm" />
        <StepDots activeStep={step} />
      </div>

      {step > 0 ? <button type="button" data-swipe-back onClick={() => setStep((current) => Math.max(0, current - 1))} className="mt-3 flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-vocali-teal-ink"><ArrowLeft aria-hidden="true" className="h-4 w-4" />Back</button> : null}

      {step === 0 ? (
        <WelcomeStep onNext={() => setStep(1)} />
      ) : step === 1 ? (
        <ChoiceStep
          eyebrow="You're not alone"
          question="What feels hardest when you speak?"
          supportText="Pick one. You can change it later."
          options={hardestThingOptions.map((option) => option.label)}
          selectedOption={
            hardestThingOptions.find((option) => option.focus === selectedFocus)
              ?.label ?? hardestThingOptions[0].label
          }
          onSelect={(label) =>
            setSelectedFocus(
              hardestThingOptions.find((option) => option.label === label)
                ?.focus ?? hardestThingOptions[0].focus,
            )
          }
          onNext={() => setStep(2)}
          buttonLabel="Continue"
        />
      ) : step === 2 ? (
        <MicCheckStep
          status={micStatus}
          onAllow={() => void askForMicrophone()}
          onContinue={() => setStep(3)}
        />
      ) : (
        <QuickRepStep
          focus={selectedFocus}
          prompt={focusQuickRepPrompts[selectedFocus].prompt}
          captchaToken={captchaToken}
          error={guestError}
          hasGuestSession={isAnonymousUser(auth.user)}
          isStarting={isStartingGuestRep}
          onCaptchaError={updateGuestError}
          onCaptchaToken={updateCaptchaToken}
          onSkip={finishOnboarding}
          onStart={() => void startQuickRep()}
        />
      )}
    </section>
  );
}

function MicCheckStep({
  status,
  onAllow,
  onContinue,
}: {
  status: MicrophoneAccessResult | "idle" | "asking";
  onAllow: () => void;
  onContinue: () => void;
}) {
  const isBlocked = status === "denied" || status === "unsupported" || status === "failed";

  return (
    <div className="flex flex-1 flex-col pt-10">
      <div className="text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white text-vocali-orange shadow-vocali-card">
          <Mic aria-hidden="true" className="h-10 w-10" />
        </div>
        <p className="mt-7 text-sm font-bold uppercase tracking-[0.1em] text-vocali-teal-ink">
          Quick mic check
        </p>
        <h1 className="mx-auto mt-3 max-w-sm text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          {isBlocked ? "Mic is off for now" : "Vocali listens, then coaches"}
        </h1>
        <p className="mx-auto mt-4 max-w-xs text-lg font-medium leading-7 text-vocali-muted">
          {isBlocked
            ? getMicrophoneAccessHelp(status)
            : "Only you hear your replay."}
        </p>
      </div>

      <div className="mt-auto space-y-4 pt-7">
        {isBlocked ? (
          <button
            type="button"
            onClick={onAllow}
            className="flex h-16 w-full items-center justify-center rounded-control bg-vocali-orange px-6 text-xl font-black text-vocali-teal-deep shadow-vocali-cta"
          >
            Try again
          </button>
        ) : (
          <button
            type="button"
            onClick={onAllow}
            disabled={status === "asking"}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-control bg-vocali-orange px-6 text-xl font-black text-vocali-teal-deep shadow-vocali-cta disabled:opacity-55"
          >
            {status === "asking" ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            {status === "asking" ? "Waiting for permission..." : "Allow microphone"}
          </button>
        )}
        <button
          type="button"
          onClick={onContinue}
          className="flex h-16 w-full items-center justify-center rounded-control border-2 border-vocali-teal-ink bg-white/55 px-6 text-lg font-bold text-vocali-teal-ink"
        >
          {isBlocked ? "Continue without mic" : "Not now"}
        </button>
      </div>
    </div>
  );
}

function WelcomeStep({ onNext }: { onNext: () => void }) {
  return (
    <div className="vocali-onboarding-welcome flex flex-1 flex-col justify-between text-center">
      <div>
        <h1 className="vocali-onboarding-welcome-heading text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          Build speaking confidence, one short prompt at a time.
        </h1>
        <p className="vocali-onboarding-welcome-copy mx-auto mt-5 max-w-xs text-lg font-medium leading-7 text-vocali-muted">
          Practise thinking out loud and speaking naturally.
        </p>
      </div>

      <div className="vocali-onboarding-mascot my-4">
        <div className="relative mx-auto flex h-64 w-full max-w-[21rem] items-center justify-center sm:h-72">
          <Mascot mood="idle" size="14.5rem" />
        </div>
      </div>

      <div className="vocali-onboarding-actions space-y-4">
        <button
          type="button"
          onClick={onNext}
          className="vocali-onboarding-action flex h-16 w-full items-center justify-center rounded-control bg-vocali-orange px-6 text-xl font-black text-vocali-teal-deep shadow-vocali-cta transition hover:-translate-y-0.5"
        >
          Get started
        </button>
        <Link
          href="/login?mode=login"
          transitionTypes={navForward}
          className="vocali-onboarding-action flex h-16 w-full items-center justify-center rounded-control border-2 border-vocali-teal-ink bg-white/55 px-6 text-lg font-bold text-vocali-teal-ink transition hover:bg-white"
        >
          I already have an account
        </Link>
      </div>
    </div>
  );
}

type ChoiceStepProps<T extends string> = {
  eyebrow: string;
  question: string;
  supportText?: string;
  options: readonly T[];
  selectedOption: T;
  onSelect: (option: T) => void;
  onNext: () => void;
  buttonLabel: string;
};

function ChoiceStep<T extends string>({
  eyebrow,
  question,
  supportText,
  options,
  selectedOption,
  onSelect,
  onNext,
  buttonLabel,
}: ChoiceStepProps<T>) {
  return (
    <div className="flex flex-1 flex-col pt-10">
      <div>
        <div className="mx-auto flex justify-center">
          <Mascot mood="thinking" size="5rem" />
        </div>
        <p className="mt-7 text-center text-sm font-bold uppercase tracking-[0.1em] text-vocali-teal-ink">
          {eyebrow}
        </p>
        <h1 className="mx-auto mt-3 max-w-sm text-center text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          {question}
        </h1>
        {supportText ? (
          <p className="mx-auto mt-4 max-w-xs text-center text-lg font-medium leading-7 text-vocali-muted">
            {supportText}
          </p>
        ) : null}
      </div>

      <div className="mt-8 space-y-3">
        {options.map((option) => {
          const isSelected = selectedOption === option;

          return (
            <button
              key={option}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                haptic("select");
                onSelect(option);
              }}
              className={`flex min-h-16 w-full items-center justify-between gap-4 rounded-control p-4 text-left text-base font-semibold shadow-vocali-card transition ${
                isSelected
                  ? "bg-vocali-teal-deep text-white"
                  : "bg-white text-vocali-teal-deep"
              }`}
            >
              <span>{option}</span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  isSelected
                    ? "bg-vocali-orange text-vocali-teal-deep"
                    : "bg-vocali-teal/12 text-vocali-teal-ink"
                }`}
              >
                {isSelected ? <Check className="h-5 w-5" /> : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 -mx-7 mt-auto bg-gradient-to-t from-background from-70% to-transparent px-7 pb-[max(1rem,var(--vocali-safe-area-bottom))] pt-7">
        <button
          type="button"
          onClick={onNext}
          className="flex h-16 w-full items-center justify-center rounded-control bg-vocali-orange px-6 text-xl font-black text-vocali-teal-deep shadow-vocali-cta"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}

function QuickRepStep({
  captchaToken,
  error,
  focus,
  hasGuestSession,
  isStarting,
  onCaptchaError,
  onCaptchaToken,
  prompt,
  onSkip,
  onStart,
}: {
  captchaToken: string | null;
  error: string | null;
  focus: FocusArea;
  hasGuestSession: boolean;
  isStarting: boolean;
  onCaptchaError: (message: string | null) => void;
  onCaptchaToken: (token: string | null) => void;
  prompt: string;
  onSkip: () => void;
  onStart: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col pt-10">
      <div>
        <div className="mx-auto flex justify-center">
          <Mascot mood="celebrating" size="5rem" />
        </div>
        <p className="mt-7 text-center text-sm font-bold uppercase tracking-[0.1em] text-vocali-teal-ink">
          First rep
        </p>
        <h1 className="mx-auto mt-3 max-w-sm text-center text-4xl font-display leading-[1.05] text-vocali-teal-deep">
          Ready for a tiny first rep?
        </h1>
        <p className="mx-auto mt-4 max-w-xs text-center text-lg font-medium leading-7 text-vocali-muted">
          15 seconds to think, 30 seconds to talk. Then a few gentle notes.
        </p>
      </div>

      <div className="mt-8 rounded-panel bg-white p-5 text-left shadow-vocali-card">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-vocali-teal-ink">
          {focus}
        </p>
        <p className="mt-3 text-2xl font-display leading-tight text-vocali-teal-deep">
          {prompt}
        </p>
        <p className="mt-4 text-sm font-medium text-vocali-muted">
          15 sec plan &middot; 30 sec speak
        </p>
      </div>

      <div className="mt-auto space-y-4 pt-7">
        <TurnstileChallenge onError={onCaptchaError} onToken={onCaptchaToken} />
        {error ? (
          <p role="alert" className="rounded-control bg-vocali-orange/10 p-3 text-center text-sm font-bold leading-5 text-vocali-orange-ink">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={onStart}
          disabled={isStarting || (!captchaToken && !hasGuestSession)}
          className="flex h-16 w-full items-center justify-center gap-2 rounded-control bg-vocali-orange px-6 text-xl font-black text-vocali-teal-deep shadow-vocali-cta disabled:opacity-55"
        >
          {isStarting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          {isStarting
            ? "Starting..."
            : !captchaToken && !hasGuestSession
              ? "Getting ready..."
              : "Try quick rep"}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="flex h-16 w-full items-center justify-center rounded-control border-2 border-vocali-teal-ink bg-white/55 px-6 text-lg font-bold text-vocali-teal-ink"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}

function StepDots({ activeStep }: { activeStep: number }) {
  return (
    <div className="flex items-center gap-2" aria-label={`Step ${activeStep + 1} of ${stepCount}`}>
      {Array.from({ length: stepCount }, (_, index) => (
        <span
          key={index}
          className={
            index === activeStep
              ? "h-2.5 w-8 rounded-full bg-vocali-orange"
              : "h-2.5 w-2.5 rounded-full bg-vocali-teal/20"
          }
        />
      ))}
    </div>
  );
}
