"use client";

import { useSearchParams } from "next/navigation";
import { LoginForm } from "@/app/login/LoginForm";

export function LoginRoute() {
  const params = useSearchParams();

  return (
    <LoginForm
      initialMode={getAuthMode(params.get("mode"))}
      redirectPath={getSafeRedirectPath(params.get("redirect"))}
    />
  );
}

function getAuthMode(value: string | null) {
  return value === "signup" ? "signup" : "login";
}

function getSafeRedirectPath(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//")) {
    return "/home";
  }

  return value;
}
