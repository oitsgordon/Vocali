import type { ReactNode } from "react";
import { PageTransition } from "@/components/layout/PageTransition";

type ScreenFrameProps = {
  children: ReactNode;
  withNavPadding?: boolean;
};

export function ScreenFrame({ children, withNavPadding = false }: ScreenFrameProps) {
  return (
    <main className="min-h-dvh bg-background text-foreground sm:px-6 sm:py-8">
      <div data-swipe-surface className="mx-auto min-h-dvh w-full max-w-[430px] overflow-hidden bg-background sm:min-h-[860px] sm:rounded-panel sm:shadow-[0_28px_80px_rgb(7_50_71/0.12)]">
        <PageTransition>
          <div className={withNavPadding ? "vocali-nav-content" : ""}>
            {children}
          </div>
        </PageTransition>
      </div>
    </main>
  );
}
