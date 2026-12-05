import type { ReactNode } from "react";
import { Mascot, type MascotMood } from "@/components/brand/Mascot";

type MascotSaysProps = {
  children: ReactNode;
  mood?: MascotMood;
  size?: string;
  className?: string;
};

/**
 * The mascot with a short speech bubble. Use it for the one friendly line
 * a screen needs, instead of a paragraph of helper text.
 */
export function MascotSays({
  children,
  mood = "idle",
  size = "4.5rem",
  className = "",
}: MascotSaysProps) {
  return (
    <div className={`flex items-end gap-2 ${className}`}>
      <Mascot mood={mood} size={size} className="shrink-0" />
      <p className="vocali-speech-bubble relative mb-3 min-w-0 rounded-card rounded-bl-md bg-white px-4 py-3 text-base font-semibold leading-snug text-vocali-teal-deep shadow-vocali-card">
        {children}
      </p>
    </div>
  );
}
