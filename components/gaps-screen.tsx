"use client";

import { ArrowRight, BookOpen, Check, DoorOpen, Eye, Lightbulb, Users, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { GapType, GapsResponse } from "@/lib/types";

const TYPE_META: Record<GapType, { label: string; icon: React.ElementType }> = {
  people: { label: "People", icon: Users },
  knowledge: { label: "Knowledge", icon: BookOpen },
  visibility: { label: "Visibility", icon: Eye },
  access: { label: "Access", icon: DoorOpen },
  skill: { label: "Skill", icon: Wrench },
};

export function GapsScreen(props: {
  goal: string;
  data: GapsResponse | null;
  loading: boolean;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onNext: () => void;
}) {
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-14">
      <div className="space-y-3">
        <p className="text-sm uppercase tracking-[0.2em] text-primary">Step 2 · Your gaps</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">Here&apos;s what&apos;s missing</h1>
        <p className="line-clamp-2 max-w-2xl text-muted-foreground">“{props.goal}”</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {props.loading || !props.data
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)
          : props.data.gaps.map((g) => {
              const meta = TYPE_META[g.type] ?? TYPE_META.people;
              const on = props.selected.has(g.id);
              return (
                <button
                  key={g.id}
                  onClick={() => props.onToggle(g.id)}
                  aria-pressed={on}
                  className={cn(
                    "group relative flex flex-col gap-3 rounded-xl border bg-card/70 p-5 text-left transition-all",
                    on ? "border-primary/70 shadow-[0_0_0_1px_var(--primary),0_8px_30px_-12px_var(--primary)]" : "border-border hover:border-primary/40",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                      <meta.icon className="size-3.5" /> {meta.label}
                    </span>
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border transition-colors",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                      )}
                    >
                      {on && <Check className="size-3" />}
                    </span>
                  </div>
                  <h3 className="text-lg font-medium leading-snug">{g.title}</h3>
                  <p className="text-sm text-muted-foreground">{g.why}</p>
                </button>
              );
            })}
      </div>

      {props.data?.overlooked && !props.loading && (
        <div className="flex gap-3 rounded-xl border border-[var(--wildcard)]/30 bg-[var(--wildcard)]/5 p-5">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-[var(--wildcard)]" />
          <p className="text-sm leading-relaxed">{props.data.overlooked}</p>
        </div>
      )}

      <Button
        size="lg"
        className="h-12 w-full text-base sm:w-fit sm:px-8"
        disabled={props.loading || props.selected.size === 0}
        onClick={props.onNext}
      >
        Explore the universes <ArrowRight />
      </Button>
    </section>
  );
}
