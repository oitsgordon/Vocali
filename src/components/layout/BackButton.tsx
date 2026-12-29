import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { navBack } from "@/components/layout/PageTransition";

export const backButtonClassName =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-white text-vocali-teal-deep shadow-vocali-button";

/** The round back arrow in a screen's top left corner. Also powers swipe back. */
export function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      transitionTypes={navBack}
      data-swipe-back
      aria-label={label}
      className={backButtonClassName}
    >
      <ArrowLeft className="h-5 w-5" strokeWidth={3} />
    </Link>
  );
}
