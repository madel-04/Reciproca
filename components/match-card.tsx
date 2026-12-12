"use client";

import { MapPin, MessageSquarePlus, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { matchPercent } from "@/lib/graph-layout";
import { LENSES, WILDCARD_COLOR, type Match } from "@/lib/types";

const STRENGTH_LABEL = { strong: "Warm", medium: "Lukewarm", weak: "Cool" } as const;

export function lensMeta(m: Match) {
  if (m.lens === "wildcard") return { label: "Wildcard · Nova", color: WILDCARD_COLOR };
  const l = LENSES.find((x) => x.id === m.lens)!;
  return { label: l.label, color: l.color };
}

export function MatchCard(props: {
  match: Match;
  active: boolean;
  onHover: (id: string | null) => void;
  onIntro: () => void;
}) {
  const m = props.match;
  const meta = lensMeta(m);
  const hops = m.warmPath?.hops ?? [];
  const pct = matchPercent(m.score);

  return (
    <article
      onMouseEnter={() => props.onHover(m.id)}
      onMouseLeave={() => props.onHover(null)}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card/70 p-4 transition-all",
        props.active ? "border-foreground/30" : "border-border",
      )}
      style={props.active ? { boxShadow: `0 0 0 1px ${meta.color}55, 0 10px 30px -15px ${meta.color}` } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold">{m.name}</h3>
          <p className="truncate text-sm text-muted-foreground">{m.role}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {pct && (
            <span className="text-sm font-semibold tabular-nums" style={{ color: meta.color }} title="Match strength, computed in code">
              {pct}
            </span>
          )}
          <span
            className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
            style={{ color: meta.color, borderColor: `${meta.color}55`, background: `${meta.color}12` }}
          >
            {meta.label}
          </span>
        </div>
      </div>

      <p className="text-sm leading-relaxed">{m.why}</p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <MapPin className="size-3.5" /> {m.city}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <Route className="size-3.5 shrink-0" />
          {hops.length ? (
            <>
              <span className="truncate">
                You → {hops.slice(1).map((h) => h.name).join(" → ")}
              </span>
              <span
                className={cn(
                  "rounded px-1 text-[10px] uppercase tracking-wide",
                  m.warmPath!.strength === "strong" ? "bg-emerald-400/15 text-emerald-300" : m.warmPath!.strength === "medium" ? "bg-sky-400/15 text-sky-300" : "bg-white/5",
                )}
              >
                {STRENGTH_LABEL[m.warmPath!.strength]}
              </span>
            </>
          ) : m.source === "nova" ? (
            "Reach via Nova Recruiter"
          ) : (
            "No warm path yet · direct message"
          )}
        </span>
      </div>

      <Button variant="secondary" size="sm" className="w-fit" onClick={props.onIntro}>
        <MessageSquarePlus /> Draft intro
      </Button>
    </article>
  );
}
