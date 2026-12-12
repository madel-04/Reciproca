"use client";

import dynamic from "next/dynamic";
import { DoorOpen, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { LENSES, WILDCARD_COLOR, type Lens, type Match, type MatchesResponse } from "@/lib/types";
import { visibleMatches } from "@/lib/visible-matches";
import { wildcardsOf } from "@/lib/wildcards";
import { MatchCard } from "./match-card";

const UniverseGraph = dynamic(() => import("./universe-graph"), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-[420px] w-full rounded-2xl" />,
});

export function UniverseScreen(props: {
  lensesOn: Set<Lens>;
  results: Partial<Record<Lens, MatchesResponse>>;
  loading: Set<Lens>;
  errors: Partial<Record<Lens, string>>;
  highlight: string | null;
  onToggleLens: (l: Lens) => void;
  wildcardOn: boolean;
  onToggleWildcard: () => void;
  onHighlight: (id: string | null) => void;
  onIntro: (m: Match) => void;
}) {
  const active = LENSES.filter((l) => props.lensesOn.has(l.id));
  const first = active.map((l) => props.results[l.id]).find(Boolean) ?? Object.values(props.results).find(Boolean);

  // 3 per lens; someone already shown under an earlier lens is replaced by that lens's next pick.
  const matches = visibleMatches(active.map((l) => l.id), props.results);
  const wildcards = wildcardsOf(first);
  const all = props.wildcardOn ? [...matches, ...wildcards] : matches;
  const anyLoading = active.some((l) => props.loading.has(l.id));

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.2em] text-primary">Step 3 · Your universe</p>
          <h1 className="text-3xl font-semibold sm:text-4xl">People who already solved it</h1>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lenses">
          {LENSES.map((l) => {
            const on = props.lensesOn.has(l.id);
            return (
              <button
                key={l.id}
                aria-pressed={on}
                onClick={() => props.onToggleLens(l.id)}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition-all",
                  on ? "text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                )}
                style={on ? { borderColor: l.color, background: `${l.color}18` } : undefined}
              >
                <span className="size-2 rounded-full" style={{ background: l.color, opacity: on ? 1 : 0.4 }} />
                {l.label}
                {props.loading.has(l.id) && <Loader2 className="size-3.5 animate-spin" />}
              </button>
            );
          })}
          {wildcards.length > 0 && (
            <button
              aria-pressed={props.wildcardOn}
              onClick={props.onToggleWildcard}
              className={cn(
                "flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition-all",
                props.wildcardOn ? "text-foreground" : "border-border text-muted-foreground hover:text-foreground",
              )}
              style={props.wildcardOn ? { borderColor: WILDCARD_COLOR, background: `${WILDCARD_COLOR}18` } : undefined}
            >
              <span className="size-2 rounded-full" style={{ background: WILDCARD_COLOR, opacity: props.wildcardOn ? 1 : 0.4 }} />
              {wildcards.length > 1 ? `Wildcards (${wildcards.length})` : "Wildcard"}
            </button>
          )}
        </div>
      </div>

      <div className="grid flex-1 gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="flex min-h-[460px] flex-col gap-3 lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)]">
          <UniverseGraph
            meName={first?.me.name ?? "You"}
            contacts={first?.contacts ?? []}
            matches={all}
            highlight={props.highlight}
            onSelect={(id) => props.onHighlight(id)}
          />
          {!!first?.doors.length && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <DoorOpen className="size-3.5 text-primary" /> Doors into your target companies:
              {first.doors.slice(0, 3).map((d) => (
                <span key={d.companyId + d.insider.id} className="rounded-full bg-primary/10 px-2 py-0.5 text-foreground/90">
                  {d.companyName} ← {d.path.hops.slice(1).map((h) => h.name).join(" → ")}
                  {d.insider.current ? "" : " (ex)"}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {active.length === 0 && <p className="text-sm text-muted-foreground">Turn on a lens to see matches.</p>}
          {active.map((l) =>
            props.errors[l.id] ? (
              <p key={l.id} className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
                {l.label}: {props.errors[l.id]}
              </p>
            ) : null,
          )}
          {all.map((m) => (
            <MatchCard
              key={`${m.lens}:${m.id}`}
              match={m}
              active={props.highlight === m.id}
              onHover={props.onHighlight}
              onIntro={() => props.onIntro(m)}
            />
          ))}
          {anyLoading && Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
        </div>
      </div>
    </section>
  );
}
