"use client";

import { ArrowRight, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { GapType, GapsResponse } from "@/lib/types";

const TYPE_LABEL: Record<GapType, string> = {
  people: "People",
  knowledge: "Knowledge",
  visibility: "Visibility",
  access: "Access",
  skill: "Skill",
};

/** Shared by the gaps and their loading state, so nothing jumps when they arrive. */
const ROW = "glass-cell grid w-full grid-cols-[1fr_auto] items-center gap-x-5 px-5 py-3";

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
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-center gap-5 px-4 py-5 lg:px-6">
      <div className="space-y-2 lg:pl-2">
        <h1 className="type-screen">Here&apos;s what&apos;s missing.</h1>
        <p className="type-body line-clamp-2 max-w-[46rem] text-foreground/75">{props.goal}</p>
      </div>

      <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-2.5">
          {!data
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={ROW}>
                  <div className="space-y-2.5 py-1">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-4 w-3/5" />
                    <Skeleton className="h-3.5 w-11/12" />
                  </div>
                  <Skeleton className="size-8 rounded-full" />
                </div>
              ))
            : data.gaps.map((g, i) => {
                const on = props.selected.has(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => props.onToggle(g.id)}
                    aria-pressed={on}
                    style={{ "--i": i } as React.CSSProperties}
                    className={cn(ROW, "group animate-rise text-left")}
                  >
                    <span className={cn("transition-opacity duration-200", !on && "opacity-60")}>
                      <span className="flex flex-wrap items-baseline gap-x-3">
                        <span className="type-card">{g.title}</span>
                        <span className="type-label text-primary">{TYPE_LABEL[g.type] ?? TYPE_LABEL.people}</span>
                      </span>
                      <span className="type-body mt-0.5 block text-foreground/75">{g.why}</span>
                    </span>
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full border transition-colors duration-200",
                        on
                          ? "border-transparent bg-primary text-primary-foreground"
                          : "border-foreground/30 text-foreground/70 group-hover:border-foreground group-hover:text-foreground",
                      )}
                    >
                      {on ? <Check className="size-4" strokeWidth={2.75} /> : <Plus className="size-4" />}
                    </span>
                  </button>
                );
              })}
        </div>

        {/* Everything after "which gaps?": what they may have overlooked, and the way on. */}
        <div className="glass relative space-y-4 p-5">
          {data?.overlooked && (
            <p style={{ "--i": total } as React.CSSProperties} className="type-body animate-rise border-b border-border pb-4">
              {data.overlooked}
            </p>
          )}
          <p className="flex items-baseline gap-2" aria-live="polite">
            {data ? (
              <>
                <span className="text-4xl font-semibold tracking-[-0.05em] tabular-nums">{props.selected.size}</span>
                <span className="type-body text-foreground/75">
                  {props.selected.size === 0 ? "gaps selected. Pick at least one." : `of ${total} gaps to solve`}
                </span>
              </>
            ) : (
              <span className="type-body text-foreground/75">Comparing your goal with what you have…</span>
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
