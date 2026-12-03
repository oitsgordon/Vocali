import type { NextConfig } from "next";

// Local test mode fakes sign-in, purchases and transcription. It must never
// ship, so refuse to build with it anywhere on Vercel.
if (process.env.NEXT_PUBLIC_VOCALI_TEST_MODE === "true" && process.env.VERCEL) {
  throw new Error(
    "NEXT_PUBLIC_VOCALI_TEST_MODE is for local builds only. Remove it from the Vercel environment.",
  );
}

const nextConfig: NextConfig = {
  // Test builds go to their own folder so they never mix with a real build.
  distDir: process.env.NEXT_PUBLIC_VOCALI_TEST_MODE === "true" ? ".next-test" : ".next",
};

export default nextConfig;
