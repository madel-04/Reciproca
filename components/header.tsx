"use client";

import { Orbit, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-6">
        <button onClick={() => props.onStep("goal")} className="flex items-center gap-2">
          <Orbit className="size-6 text-primary" />
          <span className="font-heading text-lg font-semibold tracking-tight">Talent Universe</span>
        </button>

        <nav className="hidden items-center gap-1 sm:flex">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              disabled={!props.reachable[s.id]}
              onClick={() => props.onStep(s.id)}
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-1 text-sm transition-colors disabled:opacity-35",
                props.step === s.id ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="font-heading text-xs">{i + 1}</span>
              {s.label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {props.demoActive && (
            <span className="rounded-full border border-[var(--wildcard)]/40 px-2.5 py-0.5 text-xs text-[var(--wildcard)]">
              Demo data
            </span>
          )}
          <Button variant="outline" size="sm" onClick={props.onDemo} disabled={props.demoLoading}>
            <Sparkles /> Demo
          </Button>
        </div>
      </div>
    </header>
  );
}
