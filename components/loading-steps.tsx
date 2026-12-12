"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** How long each step stays before the next one (the last stays until the answer arrives). */
export const STEP_MS = 1500;

/**
 * Says what the app is doing while it waits: the steps from lib/loading-copy.ts, one after
 * another, stopping on the last. A polite live region, so screen readers hear each step once;
 * the fade is skipped when reduced motion is on.
 */
export function LoadingSteps(props: { steps: string[]; className?: string }) {
  // Never goes back: when the list shrinks (a lens finished), it stays on its step or the new last one.
  const [i, setI] = useState(0);

  useEffect(() => {
    if (i >= props.steps.length - 1) return;
    const t = setTimeout(() => setI((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [i, props.steps.length]);

  const text = props.steps[Math.min(i, props.steps.length - 1)];
  if (!text) return null;
  return (
    <p role="status" aria-live="polite" className={cn("type-caption text-muted-foreground", props.className)}>
      <span key={text} className="inline-block motion-safe:animate-rise">
        {text}
      </span>
    </p>
  );
}
