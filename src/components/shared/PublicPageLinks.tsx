"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/authStore";
import { BackButton } from "@/components/layout/BackButton";
import { publicPageHref, publicReturnDestination } from "@/lib/publicNavigation";
import { navBack, navTab } from "@/components/layout/PageTransition";

function useReturnLink(returnTo?: string | string[]) {
  const auth = useAuth();
  const destination = publicReturnDestination(returnTo) ?? (auth.user ? "/profile" : "/");
  const label = destination.startsWith("/paywall") ? "Back to plans" : destination === "/settings/subscription" ? "Back to subscription" : destination === "/settings" ? "Back to Settings" : destination === "/profile" ? "Back to profile" : destination.startsWith("/login") ? "Back to sign in" : destination === "/home" ? "Back to Home" : "Back to welcome";
  return { destination, label };
}

export function PublicPageBackButton({ returnTo }: { returnTo?: string | string[] }) {
  const { destination, label } = useReturnLink(returnTo);
  return <BackButton href={destination} label={label} />;
}

export function PublicPageLinks({ page, returnTo }: { page: "/privacy" | "/support"; returnTo?: string | string[] }) {
  const { destination, label } = useReturnLink(returnTo);
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <Link href={publicPageHref(page === "/privacy" ? "/support" : "/privacy", destination)} transitionTypes={navTab} className="flex min-h-14 items-center justify-center rounded-control bg-white px-3 py-2 text-base font-semibold text-vocali-teal-ink shadow-vocali-card">{page === "/privacy" ? "Support" : "Privacy policy"}</Link>
      <Link href={destination} transitionTypes={navBack} scroll={false} data-nav-back className="flex min-h-14 items-center justify-center gap-2 rounded-control bg-vocali-orange px-3 py-2 text-center text-base font-black text-vocali-teal-deep"><ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" />{label}</Link>
    </div>
  );
}
