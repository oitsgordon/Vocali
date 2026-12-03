import type { Metadata } from "next";
import { Suspense } from "react";
import { PaywallRoute } from "@/components/paywall/PaywallRoute";

export const metadata: Metadata = {
  title: "Choose a plan | Vocali",
  description: "Choose a Vocali speaking practice subscription.",
  robots: {
    index: false,
    follow: false,
  },
};

// Prebuilt page; plan and return details are read from the URL in the browser.
export default function PaywallPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <PaywallRoute />
    </Suspense>
  );
}
