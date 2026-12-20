import { NextResponse } from "next/server";
import {
  isRevenueCatIosPublicKey,
  REVENUECAT_ENTITLEMENT_ID,
  getRevenueCatProductId,
} from "../../../lib/revenueCatConfig";

export const dynamic = "force-dynamic";

export function GET() {
  const revenueCatApiKey =
    process.env.NEXT_PUBLIC_REVENUECAT_API_KEY?.trim() ?? "";
  const accessGateEnabled =
    process.env.NEXT_PUBLIC_ACCESS_GATE_ENABLED === "true";
  const supportEmailConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim(),
  );
  const turnstileConfigured = Boolean(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim(),
  );
  const productionRevenueCatKey = isRevenueCatIosPublicKey(revenueCatApiKey);
  const products = [
    getRevenueCatProductId("annual", revenueCatApiKey),
    getRevenueCatProductId("monthly", revenueCatApiKey),
  ];
  const backendConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() &&
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() &&
    process.env.OPENAI_API_KEY?.trim(),
  );
  const appleRevocationConfigured = Boolean(
    process.env.APPLE_CLIENT_ID?.trim() &&
    process.env.APPLE_KEY_ID?.trim() &&
    process.env.APPLE_TEAM_ID?.trim() &&
    process.env.APPLE_PRIVATE_KEY?.trim() &&
    process.env.APPLE_TOKEN_ENCRYPTION_KEY?.trim(),
  );
  const ready =
    appleRevocationConfigured &&
    backendConfigured &&
    accessGateEnabled &&
    supportEmailConfigured &&
    turnstileConfigured &&
    productionRevenueCatKey &&
    REVENUECAT_ENTITLEMENT_ID === "vocali_pro" &&
    products.includes("com.vocali.app.premium.annual") &&
    products.includes("com.vocali.app.premium.monthly");

  return NextResponse.json(
    {
      ready,
      backendConfigured,
      appleRevocationConfigured,
      accessGateEnabled,
      supportEmailConfigured,
      turnstileConfigured,
      revenueCat: {
        configured: revenueCatApiKey.length > 0,
        entitlement: REVENUECAT_ENTITLEMENT_ID,
        productionKey: productionRevenueCatKey,
        products,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
