export type PracticePhase =
  | "shuffle"
  | "planning"
  | "mic_setup"
  | "countdown"
  | "recording"
  | "stopped"
  | "transcribing"
  | "feedback";

export type LeaveConfirmation = {
  title: string;
  description: string;
  actionLabel: string;
};

export type RecordingErrorKind = "permission" | "recording" | "unsupported";

export type BackControlProps = {
  backHref: string;
  backLabel: string;
  isBackDisabled?: boolean;
  isTimerPaused?: boolean;
  onBackRequest?: () => void;
};
