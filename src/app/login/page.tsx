import { Suspense } from "react";
import { LoginRoute } from "@/app/login/LoginRoute";

// Prebuilt page; the mode and redirect are read from the URL in the browser.
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <LoginRoute />
    </Suspense>
  );
}
