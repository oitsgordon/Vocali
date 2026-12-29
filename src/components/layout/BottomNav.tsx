"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Mic, Trophy, UserRound } from "lucide-react";
import { haptic } from "@/lib/nativeFeel";
import { navTab } from "@/components/layout/PageTransition";

const items = [
  { label: "Home", href: "/home", icon: Home },
  { label: "Practice", href: "/practice", icon: Mic },
  { label: "Progress", href: "/progress", icon: Trophy },
  { label: "Profile", href: "/profile", icon: UserRound },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav style={{ viewTransitionName: "vocali-bottom-nav" }} className="vocali-bottom-nav fixed bottom-0 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 rounded-t-panel border border-white/70 bg-white/95 px-5 pb-4 pt-3 shadow-[0_-14px_40px_rgb(7_50_71/0.12)] backdrop-blur sm:bottom-4 sm:w-[calc(100%-2rem)] sm:rounded-panel sm:pb-3">
      <div className="grid grid-cols-4 gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          // Nested pages (an attempt in Progress, Settings under Profile)
          // keep their tab highlighted.
          const isActive =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            (item.href === "/profile" && pathname.startsWith("/settings"));

          return (
            <Link
              key={item.label}
              href={item.href}
              transitionTypes={navTab}
              onClick={() => {
                if (!isActive) haptic("select");
              }}
              aria-current={isActive ? "page" : undefined}
              className={
                isActive
                  ? "flex flex-col items-center gap-1 rounded-control text-vocali-teal"
                  : "flex flex-col items-center gap-1 rounded-control text-[#8a857d]"
              }
            >
              <Icon className="h-7 w-7" strokeWidth={isActive ? 3 : 2.5} />
              <span className="text-xs font-semibold">{item.label}</span>
              <span
                className={
                  isActive
                    ? "h-1 w-8 rounded-full bg-vocali-teal"
                    : "h-1 w-8 rounded-full bg-transparent"
                }
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
