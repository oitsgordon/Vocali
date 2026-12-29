"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { VocaliLogo } from "@/components/brand/VocaliLogo";
import { ScreenFrame } from "@/components/layout/ScreenFrame";
import {
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  isNativeAppleSignInAvailable,
  requestPasswordReset,
  useAuth,
} from "@/lib/authStore";
import {
  getUserPreferences,
  saveUserPreferences,
} from "@/lib/userPreferences";
import { loginPaywallHref } from "@/lib/subscriptionPresentation";
import { isAnonymousUser } from "@/lib/guestTrial";
import { TurnstileChallenge } from "@/components/auth/TurnstileChallenge";
import { navBack, navForward } from "@/components/layout/PageTransition";

type AuthMode = "login" | "signup";
type OAuthProvider = "apple" | "google";

const isGoogleSignInEnabled = false;

export function LoginForm({
  initialMode,
  redirectPath,
}: {
  initialMode: AuthMode;
  redirectPath: string;
}) {
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmedPassword, setConfirmedPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingPasswordReset, setIsSendingPasswordReset] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const emailActionBusyRef = useRef(false);
  const isAppleSignInEnabled = useSyncExternalStore(
    subscribeToNativeAuthAvailability,
    isNativeAppleSignInAvailable,
    getUnavailableNativeAuthSnapshot,
  );
  const [oauthProvider, setOauthProvider] = useState<OAuthProvider | null>(
    null,
  );
  const suppressAuthRedirectRef = useRef(false);
  const isSignup = mode === "signup";
  const hasPermanentUser = Boolean(auth.user && !isAnonymousUser(auth.user));

  useEffect(() => {
    if (auth.isReady && hasPermanentUser && !suppressAuthRedirectRef.current) {
      router.replace(redirectPath);
    }
  }, [auth.isReady, hasPermanentUser, redirectPath, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (emailActionBusyRef.current) return;
    setMessage(null);
    if (!captchaToken) {
      setMessage("Complete the security check to continue.");
      return;
    }
    setIsSubmitting(true);
    const trimmedDisplayName = displayName.trim();

    if (isSignup && !trimmedDisplayName) {
      setMessage("Add the name you want Vocali to use.");
      setIsSubmitting(false);
      return;
    }

    if (isSignup && password !== confirmedPassword) {
      setMessage("Passwords don't match yet.");
      setIsSubmitting(false);
      return;
    }

    suppressAuthRedirectRef.current = isSignup;

    emailActionBusyRef.current = true;
    const requestToken = captchaToken;
    setCaptchaToken(null);
    let result;
    try {
      result = isSignup
      ? await signUpWithEmail({
          captchaToken: requestToken,
          displayName: trimmedDisplayName,
          email,
          password,
          redirectPath,
        })
      : await signInWithEmail({
          captchaToken: requestToken,
          email,
          password,
        });
    } catch {
      result = { ok: false, error: "We could not connect. Please try again." };
    } finally {
      emailActionBusyRef.current = false;
      setIsSubmitting(false);
      setCaptchaToken(null);
      setCaptchaResetKey((value) => value + 1);
    }

    if (result.ok && isSignup) {
      // Keep the focus chosen during onboarding; only the name is new.
      saveUserPreferences({
        ...getUserPreferences(),
        displayName: trimmedDisplayName,
      });
    }

    setIsSubmitting(false);

    if (!result.ok) {
      suppressAuthRedirectRef.current = false;
      setMessage(result.error);
      return;
    }

    if (isSignup) {
      setIsCheckingEmail(true);
      setMessage("Check your email to confirm your account.");
      return;
    }

    setMessage("Signing you in...");
  }

  async function handleOAuthSignIn(provider: OAuthProvider) {
    setMessage(null);
    setOauthProvider(provider);

    const result =
      provider === "apple"
        ? await signInWithApple()
        : await signInWithGoogle(redirectPath);

    if (!result.ok) {
      setMessage(result.error);
      setOauthProvider(null);
      return;
    }

    setMessage("Signing you in...");
    router.replace(redirectPath);
  }

  async function handleForgotPassword() {
    if (emailActionBusyRef.current) return;
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setMessage("Enter your email first.");
      return;
    }

    if (!captchaToken) {
      setMessage("Finish the security check first.");
      return;
    }

    setMessage(null);
    setIsSendingPasswordReset(true);
    emailActionBusyRef.current = true;
    const requestToken = captchaToken;
    setCaptchaToken(null);
    let result;
    try {
      result = await requestPasswordReset(trimmedEmail, requestToken);
    } catch {
      result = { ok: false, error: "We could not connect. Please try again." };
    } finally {
      emailActionBusyRef.current = false;
      setIsSendingPasswordReset(false);
      setCaptchaToken(null);
      setCaptchaResetKey((value) => value + 1);
    }
    setMessage(
      result.ok
        ? "If that email has an account, a reset link is on its way."
        : result.error,
    );
  }

  const activeOAuthProvider = auth.errorMessage ? null : oauthProvider;
  const isOAuthSignInBusy = isSubmitting || Boolean(activeOAuthProvider);
  const shouldShowSocialAuth =
    isAppleSignInEnabled || isGoogleSignInEnabled;

  if (!auth.isReady || (hasPermanentUser && !isCheckingEmail)) {
    return (
      <ScreenFrame>
        <div role="status" className="flex min-h-dvh items-center justify-center gap-3 bg-vocali-cream text-vocali-teal">
          <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin" />
          <span>{auth.isReady ? "Opening your account..." : "Checking your session..."}</span>
        </div>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame>
      <section className="vocali-safe-top vocali-safe-top-tight vocali-safe-bottom mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pb-5 pt-8 sm:min-h-[760px]">
        <div className="flex items-center justify-center gap-2">
          <VocaliLogo size="xs" variant="mark" />
          <span className="text-xl font-display text-vocali-teal-deep">
            Vocali
          </span>
        </div>

        <div className="mt-5 rounded-card bg-white/85 p-4 shadow-vocali-card ring-1 ring-white/80">
          <div className="text-center">
            <h1 className="text-3xl font-display leading-tight text-vocali-teal-deep">
              {isCheckingEmail
                ? "Check your email"
                : isSignup
                  ? "Create your account"
                  : "Welcome back"}
            </h1>
            <p className="mx-auto mt-2 max-w-[18rem] text-sm font-medium leading-6 text-vocali-muted">
              {isCheckingEmail
                ? "Open the confirmation link we sent you."
                : isSignup
                  ? "Save your practice and keep going."
                  : "Pick up where you left off."}
            </p>
          </div>

          {isCheckingEmail ? (
            <div className="mt-5 rounded-control bg-vocali-teal/10 p-4 text-center">
              <p className="text-sm font-semibold leading-5 text-vocali-teal">
                {message}
              </p>
              <button
                type="button"
                onClick={() => {
                  suppressAuthRedirectRef.current = false;
                  setIsCheckingEmail(false);
                  setMode("login");
                  setCaptchaToken(null);
                  setCaptchaResetKey((value) => value + 1);
                  setMessage(null);
                }}
                className="mt-1 min-h-11 text-sm font-bold text-vocali-teal-deep"
              >
                Use a different email
              </button>
            </div>
          ) : (
            <div className="mt-5">
              {shouldShowSocialAuth ? (
                <>
                  <div className="space-y-2.5">
                    {isAppleSignInEnabled ? (
                      <OAuthButton
                        disabled={isOAuthSignInBusy}
                        isLoading={activeOAuthProvider === "apple"}
                        onClick={() => void handleOAuthSignIn("apple")}
                        variant="apple"
                      >
                        Continue with Apple
                      </OAuthButton>
                    ) : null}
                    {isGoogleSignInEnabled ? (
                      <OAuthButton
                        disabled={isOAuthSignInBusy}
                        isLoading={activeOAuthProvider === "google"}
                        onClick={() => void handleOAuthSignIn("google")}
                        variant="google"
                      >
                        Continue with Google
                      </OAuthButton>
                    ) : null}
                  </div>

                  <div className="my-3 flex items-center gap-3">
                    <span className="h-px flex-1 bg-vocali-border" />
                    <span className="text-xs font-bold text-vocali-muted">
                      or use email
                    </span>
                    <span className="h-px flex-1 bg-vocali-border" />
                  </div>
                </>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-3">
                {isSignup ? (
                  <label className="block">
                    <span className="text-sm font-semibold text-vocali-teal-deep">
                      Display name
                    </span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-control border border-vocali-border bg-vocali-cream/80 px-4 text-base font-semibold text-vocali-teal-deep outline-none transition focus:border-vocali-teal focus:bg-white"
                      maxLength={32}
                      placeholder="Your name"
                      required
                    />
                  </label>
                ) : null}

                <label className="block">
                  <span className="text-sm font-semibold text-vocali-teal-deep">
                    Email
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-control border border-vocali-border bg-vocali-cream/80 px-4 text-base font-semibold text-vocali-teal-deep outline-none transition focus:border-vocali-teal focus:bg-white"
                    autoComplete="email"
                    required
                  />
                </label>

                <PasswordField
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  isVisible={isPasswordVisible}
                  label="Password"
                  onToggleVisibility={() =>
                    setIsPasswordVisible((current) => !current)
                  }
                  onValueChange={setPassword}
                  value={password}
                />

                {!isSignup ? (
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={isSendingPasswordReset || isSubmitting || !captchaToken || Boolean(activeOAuthProvider)}
                    className="-mt-1 block min-h-11 w-full text-right text-sm font-bold text-vocali-teal disabled:opacity-60"
                  >
                    {isSendingPasswordReset
                      ? "Sending reset link..."
                      : "Forgot password?"}
                  </button>
                ) : null}

                {isSignup ? (
                  <PasswordField
                    autoComplete="new-password"
                    isVisible={isPasswordVisible}
                    label="Confirm password"
                    onToggleVisibility={() =>
                      setIsPasswordVisible((current) => !current)
                    }
                    onValueChange={setConfirmedPassword}
                    value={confirmedPassword}
                  />
                ) : null}

                <TurnstileChallenge
                  resetKey={captchaResetKey}
                  onToken={setCaptchaToken}
                  onError={() => {}}
                />

                {message || auth.syncMessage || auth.errorMessage ? (
                  <p className="rounded-control bg-vocali-teal/10 p-3 text-sm font-semibold leading-5 text-vocali-teal">
                    {message ?? auth.syncMessage ?? auth.errorMessage}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    !captchaToken ||
                    isSendingPasswordReset ||
                    Boolean(activeOAuthProvider) ||
                    !auth.isReady
                  }
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-vocali-orange px-5 text-base font-black text-white shadow-vocali-cta disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-5 w-5 animate-spin" strokeWidth={3} />
                  ) : (
                    <ArrowRight className="h-5 w-5" strokeWidth={3} />
                  )}
                  {isSignup ? "Create account" : "Log in"}
                </button>
              </form>
            </div>
          )}
        </div>

        {!isCheckingEmail ? (
          <p className="mt-3 text-center text-sm font-medium text-vocali-muted">
            {isSignup ? "Already have an account?" : "New to Vocali?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(isSignup ? "login" : "signup");
                setCaptchaToken(null);
                setCaptchaResetKey((value) => value + 1);
                setMessage(null);
              }}
              className="min-h-11 px-1 font-semibold text-vocali-teal"
            >
              {isSignup ? "Log in" : "Create account"}
            </button>
          </p>
        ) : null}

        <Link
          href="/"
          transitionTypes={navBack}
          scroll={false}
          data-swipe-back
          className="mt-1 flex min-h-11 w-full items-center justify-center rounded-control text-sm font-bold text-vocali-teal"
        >
          Back to welcome
        </Link>
        <Link
          href={loginPaywallHref(mode, redirectPath)}
          transitionTypes={navForward}
          className="flex min-h-11 w-full items-center justify-center rounded-control text-sm font-bold text-vocali-muted underline decoration-vocali-border decoration-2 underline-offset-4"
        >
          View subscription plans
        </Link>
      </section>
    </ScreenFrame>
  );
}

function subscribeToNativeAuthAvailability(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const timeoutId = window.setTimeout(onStoreChange, 0);

  return () => {
    window.clearTimeout(timeoutId);
  };
}

function getUnavailableNativeAuthSnapshot() {
  return false;
}

function OAuthButton({
  children,
  disabled,
  isLoading,
  onClick,
  variant,
}: {
  children: React.ReactNode;
  disabled: boolean;
  isLoading: boolean;
  onClick: () => void;
  variant: OAuthProvider;
}) {
  const variantClasses =
    variant === "apple"
      ? "bg-[#111111] text-white shadow-[0_14px_24px_rgb(17_17_17/0.14)]"
      : "border border-vocali-border bg-white text-vocali-teal-deep shadow-vocali-button";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 w-full items-center justify-center gap-3 rounded-control px-5 text-base font-semibold disabled:opacity-70 ${variantClasses}`}
    >
      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin" strokeWidth={3} />
      ) : variant === "apple" ? (
        <AppleIcon />
      ) : (
        <GoogleIcon />
      )}
      {children}
    </button>
  );
}

function AppleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="currentColor"
    >
      <path d="M16.4 13.1c0-2.5 2.1-3.7 2.2-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9s-2-.9-3.3-.9c-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.8 1.3 10.3.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8 2.3-1.2 3.1-2.5c1-1.4 1.4-2.8 1.4-2.9-.1-.1-3-1.2-3-4.1ZM14 5.8c.7-.9 1.2-2.1 1.1-3.3-1.1 0-2.4.7-3.2 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.5-.6 3.2-1.4Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
      <path
        d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.7h5.4c-.2 1.2-.9 2.2-2 2.9v2.4h3.2c1.9-1.7 3-4.2 3-7.1Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 5-.9 6.6-2.6l-3.2-2.4c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.8-5.6-4.1H3.1v2.5C4.8 19.7 8.2 22 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.4 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.7H3.1C2.4 9 2 10.4 2 12s.4 3 1.1 4.3l3.3-2.5Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 3 14.7 2 12 2 8.2 2 4.8 4.3 3.1 7.7l3.3 2.5C7.2 7.9 9.4 6.1 12 6.1Z"
        fill="#EA4335"
      />
    </svg>
  );
}

function PasswordField({
  autoComplete,
  isVisible,
  label,
  onToggleVisibility,
  onValueChange,
  value,
}: {
  autoComplete: "current-password" | "new-password";
  isVisible: boolean;
  label: string;
  onToggleVisibility: () => void;
  onValueChange: (value: string) => void;
  value: string;
}) {
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <label className="block">
      <span className="text-sm font-semibold text-vocali-teal-deep">
        {label}
      </span>
      <div className="mt-1.5 flex h-11 items-center rounded-control border border-vocali-border bg-vocali-cream/80 transition focus-within:border-vocali-teal focus-within:bg-white">
        <input
          type={isVisible ? "text" : "password"}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent px-4 text-base font-semibold text-vocali-teal-deep outline-none"
          autoComplete={autoComplete}
          minLength={8}
          required
        />
        <button
          type="button"
          onClick={onToggleVisibility}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-vocali-teal"
          aria-label={isVisible ? "Hide password" : "Show password"}
        >
          <Icon className="h-5 w-5" strokeWidth={3} />
        </button>
      </div>
    </label>
  );
}
