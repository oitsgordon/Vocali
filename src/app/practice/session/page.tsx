import { Suspense } from "react";
import { PracticeSessionRoute } from "@/app/practice/session/PracticeSessionRoute";

export default function PracticeSessionPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <PracticeSessionRoute />
    </Suspense>
  );
}
