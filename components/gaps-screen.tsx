"use client";

import { ArrowRight, BookOpen, Check, DoorOpen, Eye, Lightbulb, Users, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { GapType, GapsResponse } from "@/lib/types";
import { StepLabel } from "./brand";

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
  const data = props.loading ? null : props.data;
  const total = data?.gaps.length ?? 0;

  return (
    <section className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 content-start gap-x-12 gap-y-8 px-6 py-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:py-14">
      <div className="space-y-4">
        <StepLabel step={2}>Your gaps</StepLabel>
        <h1 className="type-screen">Here&apos;s what&apos;s missing</h1>
        <div>
          <p className="type-caption font-medium text-muted-foreground">Your goal</p>
          <p className="type-body mt-1 line-clamp-3 lg:line-clamp-6">{props.goal}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="grid gap-4 sm:grid-cols-2">
          {!data
            ? Array.from({ length: 4 }).map((_, i) => <GapSkeleton key={i} />)
            : data.gaps.map((g, i) => {
                const meta = TYPE_META[g.type] ?? TYPE_META.people;
                const on = props.selected.has(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => props.onToggle(g.id)}
                    aria-pressed={on}
                    style={{ "--i": i } as React.CSSProperties}
                    className="surface flex animate-rise flex-col gap-2.5 p-5 text-left"
                  >
                    <span className="flex w-full items-center justify-between">
                      <span className="type-caption flex items-center gap-2 font-medium text-muted-foreground">
                        <meta.icon className={cn("size-4 transition-colors", on && "text-primary")} /> {meta.label}
                      </span>
                      <span
                        className={cn(
                          "flex size-5 items-center justify-center rounded-full border transition-colors",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/35",
                        )}
                      >
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                    </span>
                    <span className="type-card">{g.title}</span>
                    <span className="type-body text-muted-foreground">{g.why}</span>
                  </button>
                );
              })}
        </div>

        {data?.overlooked && (
          <div
            style={{ "--i": total } as React.CSSProperties}
            className="flex animate-rise gap-3 rounded-xl bg-[color-mix(in_srgb,var(--wildcard)_11%,var(--background))] px-5 py-4"
          >
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-[var(--wildcard)]" />
            <p className="type-body">{data.overlooked}</p>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <Button size="xl" className="w-full sm:w-fit" disabled={!data || props.selected.size === 0} onClick={props.onNext}>
          Explore the universes <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />
        </Button>
        <p className="type-caption text-muted-foreground" aria-live="polite">
          {!data
            ? "Comparing your goal with what you have…"
            : props.selected.size === 0
              ? "Select at least one gap to continue."
              : `${props.selected.size} of ${total} gaps selected. Click a card to add it or leave it out.`}
        </p>
      </div>
    </section>
  );
}

function GapSkeleton() {
  return (
    <div className="surface flex h-44 flex-col gap-3 p-5">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="mt-1 h-3.5 w-full" />
      <Skeleton className="h-3.5 w-11/12" />
      <Skeleton className="h-3.5 w-2/3" />
    </div>
  );
}
