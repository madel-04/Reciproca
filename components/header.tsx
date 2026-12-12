"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Wordmark } from "./brand";

export type Step = "goal" | "gaps" | "universe";
const STEPS: { id: Step; label: string }[] = [
  { id: "goal", label: "Goal" },
  { id: "gaps", label: "Gaps" },
  { id: "universe", label: "Universe" },
];

export function Header(props: {
  step: Step;
  reachable: Record<Step, boolean>;
  onStep: (s: Step) => void;
  onDemo: () => void;
  demoActive: boolean;
  demoLoading: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-6">
        <button onClick={() => props.onStep("goal")} aria-label="Talent Universe, back to your goal" className="rounded-md">
          <Wordmark compact={props.demoActive} />
        </button>

        <nav aria-label="Steps" className="hidden h-full items-center gap-6 sm:flex">
          {STEPS.map((s) => {
            const current = props.step === s.id;
            return (
              <button
                key={s.id}
                disabled={!props.reachable[s.id]}
                aria-current={current ? "step" : undefined}
                onClick={() => props.onStep(s.id)}
                className={cn(
                  "relative h-full text-sm font-medium transition-colors disabled:text-muted-foreground/55",
                  "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-left after:bg-primary after:transition-transform after:duration-300",
                  current ? "text-foreground after:scale-x-100" : "text-muted-foreground after:scale-x-0 enabled:hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-4">
          {props.demoActive && (
            <span className="type-caption flex items-center gap-2 text-[var(--wildcard)]">
              <span className="size-1.5 rounded-full bg-current" /> Demo data
            </span>
          )}
          <Button variant="outline" className="px-3" onClick={props.onDemo} disabled={props.demoLoading}>
            <Sparkles /> Demo
          </Button>
        </div>
      </div>
    </header>
  );
}
