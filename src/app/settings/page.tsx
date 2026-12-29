"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CreditCard,
  Crown,
  HardDrive,
  History,
  KeyRound,
  LifeBuoy,
  Pencil,
  ShieldCheck,
  Trash2,
  UserRoundX,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AuthGate } from "@/components/auth/AuthGate";
import { BackButton } from "@/components/layout/BackButton";
import { ScreenFrame } from "@/components/layout/ScreenFrame";
import { BottomSheet } from "@/components/shared/BottomSheet";
import { haptic, canUseHaptics, confirmWithActionSheet, hapticsEnabled, setHapticsEnabled } from "@/lib/nativeFeel";
import { SubscriptionControls } from "@/components/subscriptions/SubscriptionControls";
import { deleteAccount, signOut, useAuth } from "@/lib/authStore";
import { clearAllLocalVocaliData } from "@/lib/localDataCleanup";
import { clearAttempts } from "@/lib/attemptStorage";
import { clearRecordings } from "@/lib/recordingStorage";
import { useRevenueCat } from "@/lib/revenueCat";
import { subscriptionStatus } from "@/lib/subscriptionPresentation";
import { useUserPreferences } from "@/lib/useUserPreferences";
import {
  dailyGoalOptions,
  defaultUserPreferences,
  focusAreaOptions,
  type DailyGoal,
  type FocusArea,
  type UserPreferences,
} from "@/lib/userPreferences";
import { navBack, navForward } from "@/components/layout/PageTransition";

type LocalDataMessage = {
  tone: "success" | "warning";
  text: string;
};

type SavePreferenceStatus = "idle" | "saving" | "saved";

export default function SettingsPage() {
  const {
    hasLoadedPreferences,
    preferences: storedPreferences,
    savePreferences,
  } = useUserPreferences();

  return (
    <SettingsContent
      key={hasLoadedPreferences ? "loaded" : "loading"}
      storedPreferences={storedPreferences}
      savePreferences={savePreferences}
    />
  );
}

function SettingsContent({
  storedPreferences,
  savePreferences,
}: {
  storedPreferences: UserPreferences;
  savePreferences: (preferences: UserPreferences) => boolean;
}) {
  const auth = useAuth();
  const revenueCat = useRevenueCat();
  const [message, setMessage] = useState<LocalDataMessage | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [savePreferenceStatus, setSavePreferenceStatus] =
    useState<SavePreferenceStatus>("idle");
  const [preferenceError, setPreferenceError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(
    storedPreferences,
  );
  // Show changes synced from another device, unless there are unsaved edits.
  const [lastStored, setLastStored] = useState(storedPreferences);
  if (lastStored !== storedPreferences) {
    setLastStored(storedPreferences);
    if (preferences === lastStored) setPreferences(storedPreferences);
  }

  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null);

  // The real iOS action sheet in the app, the in-app sheet everywhere else.
  async function askToConfirm(confirmation: PendingConfirmation) {
    const answer = await confirmWithActionSheet({
      title: confirmation.title,
      message: confirmation.body,
      confirmLabel: confirmation.actionLabel,
    });

    if (answer === null) {
      setPendingConfirmation(confirmation);
      return;
    }

    if (answer) {
      void confirmation.onConfirm();
    }
  }

  function handleClearAttempts() {
    void askToConfirm({
      title: "Clear practice history?",
      body: "Removes history from this device. Attempts synced to your account come back next time Vocali opens.",
      actionLabel: "Clear history",
      onConfirm: clearAttemptsNow,
    });
  }

  function clearAttemptsNow() {
    clearAttempts();
    setMessage({
      tone: "success",
      text: "Practice history cleared from this device.",
    });
  }

  function handleClearRecordings() {
    void askToConfirm({
      title: "Clear saved replays?",
      body: "Removes replays on this device. History stays.",
      actionLabel: "Clear replays",
      onConfirm: clearRecordingsNow,
    });
  }

  async function clearRecordingsNow() {
    setIsClearing(true);
    const didClear = await clearRecordings();
    setIsClearing(false);
    setMessage({
      tone: didClear ? "success" : "warning",
      text: didClear
        ? "Saved replays cleared from this device."
        : "Couldn't open replay storage.",
    });
  }

  function handleSavePreferences() {
    if (savePreferenceStatus !== "idle") {
      return;
    }

    setPreferenceError(null);
    setSavePreferenceStatus("saving");
    const didSave = savePreferences(preferences);
    if (didSave) {
      haptic("success");
      setSavePreferenceStatus("saved");
      window.setTimeout(() => {
        setSavePreferenceStatus("idle");
      }, 1600);
    } else {
      haptic("error");
      setSavePreferenceStatus("idle");
      setPreferenceError("Couldn't save your preferences. Try again.");
    }
  }

  function handleResetAll() {
    void askToConfirm({
      title: "Reset Vocali on this device?",
      body: "Clears history, replays and preferences on this device. Your account stays, and synced history comes back next time Vocali opens.",
      actionLabel: "Reset device data",
      onConfirm: resetAllNow,
    });
  }

  async function resetAllNow() {
    setIsClearing(true);
    const result = await clearAllLocalVocaliData();
    setPreferences(defaultUserPreferences);
    setIsClearing(false);
    setMessage({
      tone: result.ok ? "success" : "warning",
      text: result.ok
        ? "Vocali has been reset on this device."
        : "History cleared. Some storage couldn't be opened.",
    });
  }

  async function handleDeleteAccount() {
    if (deleteConfirmation !== "DELETE" || isDeletingAccount) {
      return;
    }

    setIsDeletingAccount(true);
    setDeleteError(null);
    try {
      const result = await deleteAccount();

      if (!result.ok) {
        setDeleteError(result.error ?? "Your account could not be deleted.");
        return;
      }

      await clearAllLocalVocaliData();
      await signOut();

      if (result.manualAppleRevocationRequired) {
        window.alert(
          "Your Vocali account was deleted. To remove the remaining Apple authorization, open iPhone Settings, tap your name, choose Sign in with Apple, select Vocali, then tap Delete.",
        );
      }

      window.location.replace("/");
    } catch {
      setDeleteError("Couldn't delete your account. Try again or contact support.");
    } finally {
      setIsDeletingAccount(false);
    }
  }

  return (
    <AuthGate>
      <ScreenFrame>
        <section className="vocali-safe-top vocali-safe-bottom flex min-h-dvh flex-col px-5 pb-7 pt-7 sm:min-h-[860px]">
        <header className="flex items-center justify-between">
          <BackButton href="/profile" label="Back to profile" />
          <p className="text-base font-semibold text-vocali-teal-deep">Settings</p>
          <div className="h-11 w-11" />
        </header>

        <div className="mt-6">
          <h1 className="text-4xl font-display leading-[1.05] text-vocali-teal-deep">
            Personalise Vocali.
          </h1>
        </div>

        <section className="mt-6 rounded-panel bg-white p-5 shadow-vocali-card">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-control bg-vocali-teal/12 text-vocali-teal">
              <Pencil className="h-6 w-6" strokeWidth={3} />
            </div>
            <div>
              <h2 className="text-xl font-display text-vocali-teal-deep">
                Personalisation
              </h2>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <label className="block">
              <span className="text-sm font-semibold text-vocali-teal-deep">
                Display name
              </span>
              <input
                type="text"
                value={
                  preferences.displayName === defaultUserPreferences.displayName
                    ? ""
                    : preferences.displayName
                }
                placeholder="Your name"
                onChange={(event) =>
                  setPreferences((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                className="mt-2 h-12 w-full rounded-control border-2 border-vocali-border bg-vocali-cream px-4 text-base font-semibold text-vocali-teal-deep outline-none focus:border-vocali-teal"
                maxLength={32}
              />
            </label>

            <PreferenceChoices
              label="Focus area"
              options={focusAreaOptions}
              selectedValue={preferences.focusArea}
              onSelect={(focusArea) =>
                setPreferences((current) => ({ ...current, focusArea }))
              }
            />

            <PreferenceChoices
              label="Daily goal"
              options={dailyGoalOptions}
              selectedValue={preferences.dailyGoal}
              onSelect={(dailyGoal) =>
                setPreferences((current) => ({ ...current, dailyGoal }))
              }
            />

            <button
              type="button"
              onClick={handleSavePreferences}
              disabled={savePreferenceStatus !== "idle"}
              className={`flex h-14 w-full items-center justify-center gap-2 rounded-control px-5 text-base font-semibold text-white shadow-vocali-cta transition disabled:cursor-not-allowed ${
                savePreferenceStatus === "saved"
                  ? "bg-vocali-teal shadow-[0_12px_24px_rgb(0_167_165/0.2)]"
                  : "bg-vocali-orange disabled:opacity-85"
              }`}
            >
              {savePreferenceStatus === "saved" ? (
                <Check className="h-5 w-5" strokeWidth={4} />
              ) : null}
              {savePreferenceStatus === "saving"
                ? "Saving..."
                : savePreferenceStatus === "saved"
                  ? "Saved"
                  : "Save preferences"}
            </button>
            {savePreferenceStatus === "saved" ? (
              <p role="status" className="text-center text-sm font-semibold text-vocali-teal">
                Preferences saved.
              </p>
            ) : null}
            {preferenceError ? (
              <p role="alert" className="text-center text-sm font-semibold text-vocali-danger">
                {preferenceError}
              </p>
            ) : null}
            <HapticsToggle />
          </div>
        </section>

        <section className="mt-6 rounded-panel bg-white p-5 shadow-vocali-card">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-vocali-teal/12 text-vocali-teal">
              <Crown className="h-6 w-6" strokeWidth={2.75} />
            </div>
            <div>
              <h2 className="text-xl font-display text-vocali-teal-deep">
                Subscription
              </h2>
              <p className="mt-1 text-sm font-medium leading-5 text-vocali-muted">
                {subscriptionStatus(revenueCat)}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <SettingsLink
              href="/settings/subscription"
              icon={CreditCard}
              label="Manage subscription"
            />
            <SettingsLink href="/paywall?from=settings" icon={Crown} label="View subscription options" />
            <SubscriptionControls />
          </div>
        </section>

        <section className="mt-6 rounded-panel bg-white p-5 shadow-vocali-card">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-vocali-teal/12 text-vocali-teal">
              <ShieldCheck className="h-6 w-6" strokeWidth={2.75} />
            </div>
            <div>
              <h2 className="text-xl font-display text-vocali-teal-deep">
                Account and privacy
              </h2>
              <p className="mt-1 text-sm font-medium leading-5 text-vocali-muted">
                {auth.user?.email ?? "Your signed-in Vocali account"}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {auth.user?.identities?.some(
              (identity) => identity.provider === "email",
            ) ? (
              <SettingsLink
                href="/reset-password"
                icon={KeyRound}
                label="Change password"
              />
            ) : null}
            <SettingsLink href="/privacy?returnTo=%2Fsettings" icon={ShieldCheck} label="Privacy" />
            <SettingsLink href="/support?returnTo=%2Fsettings" icon={LifeBuoy} label="Support" />
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmation("");
                setDeleteError(null);
                setIsDeleteDialogOpen(true);
              }}
              className="flex w-full items-center justify-between gap-4 rounded-control bg-vocali-danger/10 px-4 py-3 text-left"
            >
              <div className="flex items-center gap-3">
                <UserRoundX
                  className="h-5 w-5 shrink-0 text-vocali-danger"
                  strokeWidth={3}
                />
                <div>
                  <p className="text-sm font-semibold text-vocali-danger">
                    Delete account permanently
                  </p>
                  <p className="mt-1 text-xs font-medium leading-4 text-vocali-muted">
                    Removes your account and synced data, not just this device.
                  </p>
                </div>
              </div>
              <ChevronRightIcon />
            </button>
          </div>
        </section>

        <details className="mt-6 rounded-panel bg-white p-5 shadow-vocali-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-vocali-teal/12 text-vocali-teal">
              <HardDrive className="h-6 w-6" strokeWidth={2.75} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-display text-vocali-teal-deep">
                Data on this device
              </h2>
              <p className="text-sm font-medium text-vocali-muted">
                Advanced. Tap to show.
              </p>
            </div>
            <ChevronRightIcon />
          </summary>

          <div className="mt-5 space-y-3">
            <SettingsAction
              icon={History}
              label="Clear practice history"
              onClick={handleClearAttempts}
            />
            <SettingsAction
              disabled={isClearing}
              icon={Volume2}
              label="Clear saved replays"
              onClick={handleClearRecordings}
            />
            <SettingsAction
              disabled={isClearing}
              icon={Trash2}
              label={isClearing ? "Resetting..." : "Reset Vocali on this device"}
              onClick={handleResetAll}
            />
            {message ? (
              <p
                role="status"
                className={`rounded-control p-4 text-sm font-semibold ${
                  message.tone === "success"
                    ? "bg-vocali-teal/12 text-vocali-teal-deep"
                    : "bg-vocali-danger/10 text-vocali-danger"
                }`}
              >
                {message.text}
              </p>
            ) : null}
          </div>
        </details>

        <Link
          href="/profile"
          scroll={false}
          transitionTypes={navBack}
          data-nav-back
          className="mt-auto flex h-16 w-full items-center justify-center gap-3 text-base font-semibold text-vocali-teal"
        >
          Back to profile
        </Link>
        </section>
        {pendingConfirmation ? (
          <ConfirmDialog
            confirmation={pendingConfirmation}
            onCancel={() => setPendingConfirmation(null)}
            onConfirm={() => {
              const { onConfirm } = pendingConfirmation;
              setPendingConfirmation(null);
              void onConfirm();
            }}
          />
        ) : null}
        {isDeleteDialogOpen ? (
          <BottomSheet
            labelledBy="delete-account-title"
            dismissible={!isDeletingAccount}
            onClose={() => setIsDeleteDialogOpen(false)}
          >
            <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-vocali-danger">
                    Permanent action
                  </p>
                  <h2
                    id="delete-account-title"
                    className="mt-1 text-2xl font-display text-vocali-teal-deep"
                  >
                    Delete your account?
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDeleteDialogOpen(false)}
                  disabled={isDeletingAccount}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-vocali-cream text-vocali-teal-deep disabled:opacity-50"
                  aria-label="Close account deletion confirmation"
                >
                  <X className="h-5 w-5" strokeWidth={3} />
                </button>
              </div>
              <p className="mt-4 text-sm font-medium leading-6 text-vocali-muted">
                Removes your account, synced history, transcripts and metrics.
                This can&apos;t be undone. Type DELETE to continue.
              </p>
              <div className="mt-4 rounded-control border border-vocali-orange/25 bg-vocali-orange/10 p-3">
                <p className="text-sm font-semibold leading-5 text-vocali-teal-deep">
                  Deleting your account does not cancel billing through Apple.
                </p>
                <a
                  href="https://apps.apple.com/account/subscriptions"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-vocali-teal underline underline-offset-4"
                >
                  Manage Apple subscription
                </a>
              </div>
              <label className="mt-4 block">
                <span className="sr-only">Type DELETE to confirm</span>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(event) =>
                    setDeleteConfirmation(event.target.value)
                  }
                  autoComplete="off"
                  placeholder="DELETE"
                  className="h-12 w-full rounded-control border-2 border-vocali-border bg-vocali-cream px-4 text-base font-semibold text-vocali-teal-deep outline-none focus:border-vocali-danger"
                />
              </label>
              {deleteError ? <p role="alert" className="mt-3 text-sm font-bold leading-5 text-vocali-teal-deep">{deleteError}</p> : null}
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={
                  deleteConfirmation !== "DELETE" || isDeletingAccount
                }
                className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-control bg-vocali-danger px-4 text-base font-black text-white disabled:opacity-45"
              >
                <Trash2 className="h-5 w-5" strokeWidth={3} />
                {isDeletingAccount
                  ? "Deleting account..."
                  : "Delete account permanently"}
              </button>
          </BottomSheet>
        ) : null}
      </ScreenFrame>
    </AuthGate>
  );
}

type SettingsActionProps = {
  disabled?: boolean;
  icon: typeof History;
  label: string;
  onClick: () => void | Promise<void>;
};

function SettingsLink({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof History;
  label: string;
}) {
  return (
    <Link
      href={href}
      transitionTypes={navForward}
      className="flex w-full items-center justify-between gap-4 rounded-control bg-vocali-cream px-4 py-3 text-left"
    >
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 shrink-0 text-vocali-teal" strokeWidth={3} />
        <p className="text-sm font-semibold text-vocali-teal-deep">{label}</p>
      </div>
      <ChevronRightIcon />
    </Link>
  );
}

function PreferenceChoices<T extends FocusArea | DailyGoal>({
  label,
  onSelect,
  options,
  selectedValue,
}: {
  label: string;
  onSelect: (value: T) => void;
  options: readonly T[];
  selectedValue: T;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-vocali-teal-deep">{label}</p>
      <div className="mt-2 space-y-2">
        {options.map((option) => {
          const isSelected = option === selectedValue;

          return (
            <button
              key={option}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                haptic("select");
                onSelect(option);
              }}
              className={`flex min-h-11 w-full items-center justify-between rounded-control px-4 py-3 text-left text-sm font-bold transition ${
                isSelected
                  ? "bg-vocali-teal text-white shadow-[0_10px_20px_rgb(0_167_165/0.16)]"
                  : "bg-vocali-cream text-vocali-muted"
              }`}
            >
              {option}
              {isSelected ? (
                <Check className="h-4 w-4 shrink-0" strokeWidth={4} />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SettingsAction({
  disabled = false,
  icon: Icon,
  label,
  onClick,
}: SettingsActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center justify-between gap-4 rounded-control bg-vocali-cream px-4 py-3 text-left transition disabled:opacity-65"
    >
      <div className="flex items-center gap-3">
        <Icon
          className="h-5 w-5 shrink-0 text-vocali-teal"
          strokeWidth={3}
        />
        <div>
          <p className="text-sm font-semibold text-vocali-teal-deep">{label}</p>
        </div>
      </div>
      <ChevronRightIcon />
    </button>
  );
}

function ChevronRightIcon() {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-vocali-teal">
      <ArrowLeft className="h-4 w-4 rotate-180" strokeWidth={3} />
    </span>
  );
}

type PendingConfirmation = {
  title: string;
  body: string;
  actionLabel: string;
  onConfirm: () => void | Promise<void>;
};

function ConfirmDialog({
  confirmation,
  onCancel,
  onConfirm,
}: {
  confirmation: PendingConfirmation;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <BottomSheet
      role="alertdialog"
      labelledBy="settings-confirm-title"
      describedBy="settings-confirm-body"
      onClose={onCancel}
    >
      {(close) => (
        <>
          <h2
            id="settings-confirm-title"
            className="text-2xl font-display text-vocali-teal-deep"
          >
            {confirmation.title}
          </h2>
          <p
            id="settings-confirm-body"
            className="mt-2 text-sm font-semibold leading-5 text-vocali-muted"
          >
            {confirmation.body}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={close}
              className="flex h-12 items-center justify-center rounded-control border-2 border-vocali-teal bg-white text-base font-semibold text-vocali-teal"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="flex h-12 items-center justify-center rounded-control bg-vocali-danger text-base font-black text-white"
            >
              {confirmation.actionLabel}
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}

function HapticsToggle() {
  const [isAvailable, setIsAvailable] = useState(false);
  const [isOn, setIsOn] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsAvailable(canUseHaptics());
      setIsOn(hapticsEnabled());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!isAvailable) return null;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => {
        setHapticsEnabled(!isOn);
        setIsOn(!isOn);
        // Plays only when switching on, so you feel what you turned on.
        haptic("select");
      }}
      className="flex min-h-11 w-full items-center gap-4 text-left"
    >
      <span className="min-w-0 flex-1 text-base font-semibold text-vocali-teal-deep">
        Haptics
      </span>
      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
          isOn ? "bg-vocali-teal" : "bg-vocali-border"
        }`}
      >
        <span
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgb(7_50_71/0.2)] transition-[left] ${
            isOn ? "left-7" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}
