"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { markBackTo, rememberScroll, takeScrollFor } from "@/lib/scrollMemory";

/**
 * Restores scroll after a back link (data-swipe-back or data-nav-back).
 * Those links set scroll={false} so Next leaves the position to us.
 */
export function ScrollMemory() {
  const pathname = usePathname();

  useEffect(() => {
    function onClick(event: MouseEvent) {
      rememberScroll(window.location.pathname, window.scrollY);
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[data-swipe-back], a[data-nav-back]")
          : null;
      const href = link?.getAttribute("href");
      if (href) markBackTo(href);
    }

    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  // Before paint, so the page never shows at the wrong position.
  useLayoutEffect(() => {
    const y = takeScrollFor(pathname);
    if (y !== null) window.scrollTo(0, y);
  }, [pathname]);

  return null;
}
