"use client";

import { useSearchParams } from "next/navigation";
import { PaywallScreen } from "@/components/paywall/PaywallScreen";

const paywallSources = ["settings", "subscription", "login", "onboarding", "gate"] as const;
type PaywallSource = (typeof paywallSources)[number];

function isPaywallSource(value: string | null): value is PaywallSource {
  return paywallSources.includes(value as PaywallSource);
}

export function PaywallRoute() {
  const params = useSearchParams();
  const source = params.get("from");

  return (
    <PaywallScreen
      entry={{
        from: isPaywallSource(source) ? source : undefined,
        mode: params.get("mode") === "signup" ? "signup" : "login",
        redirect: params.get("redirect") ?? undefined,
        plan: params.get("plan") ?? undefined,
      }}
    />
  );
}
