"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Notice } from "./notice";

function Inner() {
  const denied = useSearchParams().get("denied");
  if (!denied) return null;
  return (
    <Notice tone="warning" className="mb-5" title="You don’t have access to that page">
      We brought you to your home page instead. If you need access, please ask a manager.
    </Notice>
  );
}

/** Shown after the proxy redirects a signed-in user away from a page their role can't open. */
export function DeniedNotice() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
