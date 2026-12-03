import type { CSSProperties } from "react";

// Working name. Swap here once the mascot has a final name.
export const MASCOT_NAME = "Vo";

export type MascotMood = "idle" | "listening" | "thinking" | "celebrating";

type MascotProps = {
  mood?: MascotMood;
  /** Rendered width and height in CSS units, e.g. "12rem" or "clamp(5rem, 14dvh, 7rem)". */
  size?: string;
  /** 0 to 1. Only used while listening, to make the sound waves follow the mic. */
  level?: number;
  /** Give the mascot an accessible name. Leave empty when it's decorative. */
  label?: string;
  className?: string;
};

const TEAL = "#00a7a5";
const TEAL_LIGHT = "#5fe0d6";
const TEAL_SHADE = "#0a8f8d";
const INK = "#073247";
const ORANGE = "#ff7a1a";

function clampLevel(level: number | undefined) {
  if (level === undefined || Number.isNaN(level)) {
    return 0;
  }

  return Math.min(Math.max(level, 0), 1);
}

function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === "celebrating") {
    // Happy closed eyes, like ^ ^
    return (
      <g fill="none" stroke={INK} strokeLinecap="round" strokeWidth="7">
        <path d="M66 100 Q76 86 86 100" />
        <path d="M114 100 Q124 86 134 100" />
      </g>
    );
  }

  // Thinking looks up and to the side
  const offsetX = mood === "thinking" ? 5 : mood === "listening" ? 3 : 0;
  const offsetY = mood === "thinking" ? -7 : 0;

  return (
    <g className="vocali-mascot-eyes" fill={INK}>
      <ellipse cx={76 + offsetX} cy={98 + offsetY} rx="9" ry="12" />
      <ellipse cx={124 + offsetX} cy={98 + offsetY} rx="9" ry="12" />
      <circle cx={79 + offsetX} cy={93 + offsetY} r="3" fill="#fff" />
      <circle cx={127 + offsetX} cy={93 + offsetY} r="3" fill="#fff" />
    </g>
  );
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case "celebrating":
      return (
        <g>
          <path d="M80 122 Q100 156 120 122 Z" fill={INK} />
          <path d="M89 136 Q100 146 111 136 Q100 131 89 136 Z" fill={ORANGE} />
        </g>
      );
    case "listening":
      return <ellipse cx="102" cy="130" rx="8" ry="7" fill={INK} />;
    case "thinking":
      return (
        <path
          d="M92 131 Q102 127 112 129"
          fill="none"
          stroke={INK}
          strokeLinecap="round"
          strokeWidth="6"
        />
      );
    default:
      return (
        <path
          d="M84 124 Q100 142 116 124"
          fill="none"
          stroke={INK}
          strokeLinecap="round"
          strokeWidth="7"
        />
      );
  }
}

function Arms({ mood }: { mood: MascotMood }) {
  // Arms are thick round-capped strokes, so no SVG transforms are needed.
  if (mood === "celebrating") {
    // Both arms up, starting inside the body so they read as attached
    return (
      <g fill="none" stroke={TEAL_SHADE} strokeLinecap="round" strokeWidth="22">
        <path d="M60 90 L38 50" />
        <path d="M140 90 L162 50" />
      </g>
    );
  }

  // Left arm resting at the side, behind the body
  return (
    <path
      d="M50 128 L34 154"
      fill="none"
      stroke={TEAL_SHADE}
      strokeLinecap="round"
      strokeWidth="22"
    />
  );
}

/** Right hand holding the mic up beside the face. Drawn in front of the body. */
function MicHand() {
  return (
    <g transform="rotate(-16 158 128)">
      <rect x="152" y="118" width="12" height="40" rx="6" fill={ORANGE} />
      <rect x="144" y="92" width="28" height="36" rx="14" fill={ORANGE} />
      <path
        d="M151 104 h14 M151 112 h14"
        stroke="#fff"
        strokeLinecap="round"
        strokeOpacity="0.7"
        strokeWidth="3"
      />
      <ellipse cx="158" cy="142" rx="13" ry="12" fill={TEAL_SHADE} />
    </g>
  );
}

function Extras({ mood, level }: { mood: MascotMood; level: number }) {
  if (mood === "thinking") {
    return (
      <g fill={TEAL}>
        <circle className="vocali-mascot-dot" cx="150" cy="40" r="6" />
        <circle className="vocali-mascot-dot" cx="166" cy="26" r="7" />
        <circle className="vocali-mascot-dot" cx="184" cy="12" r="8" />
      </g>
    );
  }

  if (mood === "listening") {
    const waveStyle = {
      "--vocali-wave-level": 0.55 + level * 0.45,
    } as CSSProperties;

    return (
      <g
        className="vocali-mascot-waves"
        fill="none"
        stroke={ORANGE}
        strokeLinecap="round"
        strokeWidth="5"
        style={waveStyle}
      >
        <path className="vocali-mascot-wave" d="M186 86 Q196 104 186 122" />
        <path className="vocali-mascot-wave" d="M196 74 Q212 104 196 134" />
      </g>
    );
  }

  if (mood === "celebrating") {
    return (
      <g className="vocali-mascot-sparkles">
        <path d="M24 30 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z" fill={ORANGE} />
        <path d="M176 22 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill={TEAL} />
        <circle cx="186" cy="64" r="5" fill={ORANGE} />
        <circle cx="14" cy="88" r="4" fill={TEAL} />
      </g>
    );
  }

  return null;
}

/**
 * Vocali's mascot. A round little speaker with sound bars for hair.
 * Each mood has its own pose and a small looping animation. Animations
 * are switched off for people who prefer reduced motion (see globals.css).
 */
export function Mascot({
  mood = "idle",
  size = "12rem",
  level,
  label,
  className = "",
}: MascotProps) {
  const safeLevel = clampLevel(level);

  return (
    <div
      className={`vocali-mascot relative inline-block ${className}`}
      data-mood={mood}
      style={{ width: size, height: size }}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <svg
        viewBox="0 0 200 200"
        width="100%"
        height="100%"
        overflow="visible"
        focusable="false"
      >
        <ellipse cx="100" cy="188" rx="58" ry="8" fill={TEAL} opacity="0.12" />

        <g className="vocali-mascot-body">
          {/* Sound-bar hair, borrowed from the logo */}
          <g fill={TEAL_SHADE}>
            <rect x="84" y="24" width="8" height="22" rx="4" />
            <rect x="96" y="14" width="8" height="32" rx="4" />
            <rect x="108" y="22" width="8" height="24" rx="4" />
          </g>

          <Arms mood={mood} />

          <ellipse cx="100" cy="112" rx="68" ry="66" fill={TEAL} />
          <ellipse cx="78" cy="78" rx="30" ry="20" fill={TEAL_LIGHT} opacity="0.55" />

          <circle cx="62" cy="122" r="9" fill="#ffa184" opacity="0.9" />
          <circle cx="138" cy="122" r="9" fill="#ffa184" opacity="0.9" />

          <Eyes mood={mood} />
          <Mouth mood={mood} />

          {mood === "celebrating" ? null : <MicHand />}
        </g>

        <Extras mood={mood} level={safeLevel} />
      </svg>
    </div>
  );
}
