"use client";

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
    <div className="sticky top-0 z-30 h-(--header-height) shrink-0 px-4 pt-4 shorter:pt-2.5 lg:px-6">
      <header className="glass relative mx-auto grid h-15 shorter:h-13 max-w-[80rem] grid-cols-[1fr_auto] items-center rounded-full! pr-2.5 pl-5 sm:grid-cols-[1fr_auto_1fr]">
        <button
          onClick={() => props.onStep("goal")}
          aria-label="Talent Universe, back to your goal"
          className="w-fit rounded-full"
        >
          <Wordmark compact={props.demoActive} />
        </button>

        <nav aria-label="Steps" className="hidden items-center gap-1 sm:flex">
          {STEPS.map((s) => {
            const current = props.step === s.id;
            return (
              <button
                key={s.id}
                disabled={!props.reachable[s.id]}
                aria-current={current ? "step" : undefined}
                onClick={() => props.onStep(s.id)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors disabled:text-foreground/55",
                  current ? "bg-foreground/12 text-foreground" : "text-muted-foreground enabled:hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-4">
          {props.demoActive && (
            <span className="type-caption flex items-center gap-2 text-muted-foreground">
              <span className="size-1.5 rounded-full bg-[var(--wildcard)]" /> Demo data
            </span>
          )}
          <Button variant="outline" className="h-10 px-5" onClick={props.onDemo} disabled={props.demoLoading}>
            Demo
          </Button>
        </div>
      </header>
    </div>
  );
}
