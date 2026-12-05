import Link from "next/link";
import type { ReactNode } from "react";

type PrimaryButtonProps = {
  children: ReactNode;
  href: string;
  variant?: "primary" | "secondary";
};

export function PrimaryButton({
  children,
  href,
  variant = "primary",
}: PrimaryButtonProps) {
  return (
    <Link
      href={href}
      className={
        variant === "primary"
          ? "flex h-16 w-full items-center justify-center rounded-control bg-vocali-orange px-6 text-xl font-black text-white shadow-vocali-cta transition hover:-translate-y-0.5"
          : "flex h-16 w-full items-center justify-center rounded-control border-2 border-vocali-teal bg-white/55 px-6 text-lg font-black text-vocali-teal transition hover:bg-white"
      }
    >
      {children}
    </Link>
  );
}
