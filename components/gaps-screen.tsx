"use client";

import { ArrowRight, Check, DoorOpen, Eye, Lightbulb, Plus, Users, Wrench, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadingSteps } from "./loading-steps";
import { splitOverlooked } from "@/lib/overlooked";
import { cn } from "@/lib/utils";
import type { GapType, GapsResponse } from "@/lib/types";

const TYPES: Record<GapType, { label: string; Icon: LucideIcon }> = {
  people: { label: "People", Icon: Users },
  knowledge: { label: "Knowledge", Icon: Lightbulb },
  visibility: { label: "Visibility", Icon: Eye },
  access: { label: "Access", Icon: DoorOpen },
  skill: { label: "Skill", Icon: Wrench },
};

/** Shared by the gaps and their loading state, so nothing jumps when they arrive. */
const CARD = "glass-cell flex w-full flex-col items-start p-5 short:p-4";

export function GapsScreen(props: {
  goal: string;
  data: GapsResponse | null;
  loading: boolean;
  /** What to say while the gaps load (lib/loading-copy.ts). */
  loadingSteps?: string[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onNext: () => void;
}) {
  const data = props.loading ? null : props.data;
  const total = data?.gaps.length ?? 0;

  const overlooked = data?.overlooked ? splitOverlooked(data.overlooked) : null;

  return (
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-center gap-5 px-4 py-5 short:gap-4 short:py-4 lg:px-6">
      <div className="space-y-2 short:space-y-1 lg:pl-2">
        <h1 className="type-screen">Here&apos;s what&apos;s missing.</h1>
        {/* They wrote this a moment ago: a reminder is enough. */}
        <p className="type-caption max-w-[46rem] truncate text-muted-foreground" title={props.goal}>
          For your goal: {props.goal}
        </p>
        {!data && props.loadingSteps?.length ? <LoadingSteps steps={props.loadingSteps} className="text-foreground/80" /> : null}
      </div>

      <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Read at a glance: the titles alone say what's missing, the reason is there for whoever wants it. */}
        <div className="grid gap-3 sm:grid-cols-2">
          {!data
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={CARD}>
                  <div className="flex w-full items-center justify-between">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="size-8 rounded-full" />
                  </div>
                  <Skeleton className="mt-3.5 h-5 w-11/12" />
                  <Skeleton className="mt-2 h-5 w-3/5" />
                  <Skeleton className="mt-4 h-3 w-full" />
                  <Skeleton className="mt-2 mb-1 h-3 w-4/5" />
                </div>
              ))
            : data.gaps.map((g, i) => {
                const on = props.selected.has(g.id);
                const { label, Icon } = TYPES[g.type] ?? TYPES.people;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => props.onToggle(g.id)}
                    aria-pressed={on}
                    style={{ "--i": i } as React.CSSProperties}
                    className={cn(CARD, "group animate-rise text-left sm:last:odd:col-span-2")}
                  >
                    <span className="flex w-full items-center justify-between">
                      <span className={cn("type-label flex items-center gap-2 text-primary transition-opacity", !on && "opacity-60")}>
                        <Icon className="size-4" /> {label}
                      </span>
                      <span
                        className={cn(
                          "flex size-8 items-center justify-center rounded-full border transition-colors duration-200 short:size-7",
                          on
                            ? "border-transparent bg-primary text-primary-foreground"
                            : "border-foreground/30 text-muted-foreground group-hover:border-foreground group-hover:text-foreground",
                        )}
                      >
                        {on ? <Check className="size-4" strokeWidth={2.75} /> : <Plus className="size-4" />}
                      </span>
                    </span>
                    <span className={cn("transition-opacity duration-200", !on && "opacity-60")}>
                      <span className="type-lead mt-2.5 block short:mt-1.5">{g.title}</span>
                      <span className="type-caption mt-2 block text-pretty text-muted-foreground short:mt-1.5">{g.why}</span>
                    </span>
                  </button>
                );
              })}
        </div>

        {/* Everything after "which gaps?": what they may have overlooked, and the way on. */}
        {/* It sticks to the bottom of the window, so the button is there before they scroll. */}
        <div className="glass relative space-y-5 p-6 short:space-y-4 short:p-5 lg:sticky lg:bottom-4">
          {overlooked && (
            <div style={{ "--i": total } as React.CSSProperties} className="animate-rise border-b border-border pb-5 short:pb-4">
              <p className={overlooked.what ? "type-lead" : "type-body"}>
                {overlooked.lead}
                {overlooked.what && <span className="text-primary">{overlooked.what}</span>}
                {overlooked.mark}
              </p>
              {overlooked.rest && <p className="type-caption mt-2 text-pretty text-muted-foreground">{overlooked.rest}</p>}
            </div>
          )}
          <p className="flex items-baseline gap-2" aria-live="polite">
            {data ? (
              <>
                <span className="text-4xl font-semibold tracking-[-0.05em] tabular-nums">{props.selected.size}</span>
                <span className="type-body text-muted-foreground">
                  {props.selected.size === 0 ? "gaps selected. Pick at least one." : `of ${total} gaps to solve`}
                </span>
              </>
            ) : (
              <span className="type-body text-muted-foreground">Comparing your goal with what you have…</span>
            )}
          </p>
          <Button size="xl" className="w-full" disabled={!data || props.selected.size === 0} onClick={props.onNext}>
            Explore the universes <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />
          </Button>
        </div>
      </div>
    </section>
  );
}
