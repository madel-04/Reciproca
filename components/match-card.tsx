"use client";

import { MapPin, MessageSquarePlus, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { matchPercent } from "@/lib/graph-layout";
import { LENSES, WILDCARD_COLOR, type Match } from "@/lib/types";

const STRENGTH_LABEL = { strong: "Warm", medium: "Lukewarm", weak: "Cool" } as const;

export function lensMeta(m: Match) {
  if (m.lens === "wildcard") return { label: "Wildcard from Nova", color: WILDCARD_COLOR };
  const l = LENSES.find((x) => x.id === m.lens)!;
  return { label: l.label, color: l.color };
}

export function MatchCard(props: {
  match: Match;
  active: boolean;
  /** Position in the list, for the staggered entrance. */
  index: number;
  onHover: (id: string | null) => void;
  onIntro: () => void;
}) {
  const m = props.match;
  const meta = lensMeta(m);
  const hops = m.warmPath?.hops ?? [];
  const pct = matchPercent(m.score);

  return (
    <article
      data-match={m.id}
      data-active={props.active}
      onMouseEnter={() => props.onHover(m.id)}
      onMouseLeave={() => props.onHover(null)}
      onFocus={() => props.onHover(m.id)}
      onBlur={() => props.onHover(null)}
      style={{ "--tone": meta.color, "--i": props.index } as React.CSSProperties}
      className="surface flex animate-rise flex-col gap-2.5 p-5"
    >
      <div className="type-caption flex items-center justify-between gap-3 font-medium">
        <span className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full bg-(--tone)" /> {meta.label}
        </span>
        {pct && (
          <span className="text-(--tone) tabular-nums" title="Match strength, computed in code">
            {pct} match
          </span>
        )}
      </div>

      <div className="min-w-0">
        <h3 className="type-card truncate">{m.name}</h3>
        <p className="type-caption truncate text-muted-foreground" title={m.role}>
          {m.role}
        </p>
      </div>

      <p className="type-body">{m.why}</p>

      <div className="mt-1 flex items-center justify-between gap-4">
        <div className="type-caption flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" /> {m.city}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <Route className="size-3.5 shrink-0" />
            {hops.length ? (
              <>
                <span className="truncate text-foreground">You → {hops.slice(1).map((h) => h.name).join(" → ")}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-xs font-medium",
                    m.warmPath!.strength === "weak" ? "bg-foreground/8" : "bg-foreground/15 text-foreground",
                  )}
                >
                  {STRENGTH_LABEL[m.warmPath!.strength]}
                </span>
              </>
            ) : m.source === "nova" ? (
              "Reach via Nova Recruiter"
            ) : (
              "No warm path yet"
            )}
          </span>
        </div>
        <Button variant="secondary" className="bg-foreground/10 px-3 hover:bg-foreground/16" onClick={props.onIntro}>
          <MessageSquarePlus /> Draft intro
        </Button>
      </div>
    </article>
  );
}

export function MatchSkeleton() {
  return (
    <div className="surface flex flex-col gap-3 p-5">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-5 w-40" />
      <Skeleton className="mt-1 h-3.5 w-full" />
      <Skeleton className="h-3.5 w-11/12" />
      <Skeleton className="h-8 w-28 self-end" />
    </div>
  );
}
