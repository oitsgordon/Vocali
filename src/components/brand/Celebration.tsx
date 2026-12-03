import type { CSSProperties } from "react";

type Piece = {
  color: string;
  dx: number;
  dy: number;
  rotate: number;
  delay: number;
  shape: "dot" | "bar";
};

const COLORS = ["#ff7a1a", "#00a7a5", "#ffc857", "#5fe0d6"];

// Fixed layout so server and client render the same thing.
// Pieces fan out in a rough circle, a bit heavier upwards.
export const CELEBRATION_PIECES: Piece[] = Array.from({ length: 16 }, (_, index) => {
  const angle = (index / 16) * Math.PI * 2;
  const distance = index % 2 === 0 ? 96 : 70;

  return {
    color: COLORS[index % COLORS.length],
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance - 24),
    rotate: (index * 47) % 360,
    delay: (index % 4) * 40,
    shape: index % 3 === 0 ? "dot" : "bar",
  };
});

/**
 * A one-off confetti burst. Place it inside a relatively positioned parent;
 * it fills the parent and never takes pointer events.
 */
export function Celebration({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`vocali-celebration pointer-events-none absolute inset-0 flex items-center justify-center ${className}`}
    >
      {CELEBRATION_PIECES.map((piece, index) => {
        const style = {
          "--vocali-confetti-x": `${piece.dx}px`,
          "--vocali-confetti-y": `${piece.dy}px`,
          "--vocali-confetti-r": `${piece.rotate}deg`,
          animationDelay: `${piece.delay}ms`,
          background: piece.color,
        } as CSSProperties;

        return (
          <span
            key={index}
            className={
              piece.shape === "dot"
                ? "vocali-confetti absolute h-2.5 w-2.5 rounded-full"
                : "vocali-confetti absolute h-3.5 w-1.5 rounded-full"
            }
            style={style}
          />
        );
      })}
    </div>
  );
}
