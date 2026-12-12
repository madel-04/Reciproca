"use client";

import dynamic from "next/dynamic";
import { DoorOpen, Loader2 } from "lucide-react";
import { useRef } from "react";
import { LENSES, type CompanyDoor, type Lens, type Match, type MatchesResponse } from "@/lib/types";
import { visibleMatches } from "@/lib/visible-matches";
import { StepLabel } from "./brand";
import { MatchCard, MatchSkeleton } from "./match-card";
import { Notice } from "./notice";
import { Starfield } from "./starfield";

const UniverseGraph = dynamic(() => import("./universe-graph"), { ssr: false });

export function UniverseScreen(props: {
  lensesOn: Set<Lens>;
  results: Partial<Record<Lens, MatchesResponse>>;
  loading: Set<Lens>;
  errors: Partial<Record<Lens, string>>;
  highlight: string | null;
  onToggleLens: (l: Lens) => void;
  onRetryLens: (l: Lens) => void;
  onHighlight: (id: string | null) => void;
  onIntro: (m: Match) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const active = LENSES.filter((l) => props.lensesOn.has(l.id));
  const first = active.map((l) => props.results[l.id]).find(Boolean) ?? Object.values(props.results).find(Boolean);

  // 3 per lens; someone already shown under an earlier lens is replaced by that lens's next pick.
  const matches = visibleMatches(active.map((l) => l.id), props.results);
  const wildcard = first?.wildcard ?? null;
  const all = wildcard ? [...matches, wildcard] : matches;
  const anyLoading = active.some((l) => props.loading.has(l.id));
  const failed = active.filter((l) => props.errors[l.id]);

  // Clicking a node brings its card into view.
  const selectFromGraph = (id: string) => {
    props.onHighlight(id);
    listRef.current
      ?.querySelector(`[data-match="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  return (
    // On desktop the screen fits the window: the graph stays put and only the cards scroll.
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-6 pt-7 pb-6 lg:h-[calc(100dvh-4.0625rem)] lg:min-h-[31rem] lg:flex-none">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="space-y-2">
          <StepLabel step={3}>Your universe</StepLabel>
          <h1 className="type-screen">People who already solved it</h1>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lenses">
          {LENSES.map((l) => {
            const on = props.lensesOn.has(l.id);
            return (
              <button
                key={l.id}
                type="button"
                aria-pressed={on}
                onClick={() => props.onToggleLens(l.id)}
                className="chip px-4 py-1.5 text-sm"
                style={{ "--tone": l.color } as React.CSSProperties}
              >
                {props.loading.has(l.id) ? (
                  <Loader2 className="size-2.5 animate-spin text-(--tone)" strokeWidth={4} />
                ) : (
                  <span className="size-2.5 rounded-full border-2 border-(--tone)" style={on ? { background: l.color } : undefined} />
                )}
                {l.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-(--panel)">
          <div className="relative h-[26rem] min-h-0 lg:h-auto lg:flex-1">
            <Starfield />
            <UniverseGraph
              meName={first?.me.name ?? "You"}
              contacts={first?.contacts ?? []}
              matches={all}
              highlight={props.highlight}
              onSelect={selectFromGraph}
            />
          </div>
          {!!first?.doors.length && <Doors doors={first.doors} />}
        </div>

        <div
          ref={listRef}
          className="flex min-h-0 flex-col gap-3 lg:-mr-3 lg:overflow-y-auto lg:pr-3 lg:pb-6 lg:[mask-image:linear-gradient(to_top,transparent,black_2rem)] lg:[scrollbar-color:var(--secondary)_transparent] lg:[scrollbar-width:thin]"
        >
          {active.length === 0 && (
            <Notice title="All lenses are off">Turn one on above to see the people behind it.</Notice>
          )}
          {failed.map((l) => (
            <Notice
              key={l.id}
              tone="error"
              title={`We couldn't load "${l.label}"`}
              action={{ label: "Try again", onClick: () => props.onRetryLens(l.id) }}
            >
              {props.errors[l.id]}
            </Notice>
          ))}
          {active.length > 0 && !anyLoading && !failed.length && matches.length === 0 && (
            <Notice title="No strong matches here">Turn on another lens, or go back to Gaps and change your selection.</Notice>
          )}
          {all.map((m, i) => (
            <MatchCard
              key={`${m.lens}:${m.id}`}
              match={m}
              index={Math.min(i, 5)}
              active={props.highlight === m.id}
              onHover={props.onHighlight}
              onIntro={() => props.onIntro(m)}
            />
          ))}
          {anyLoading && Array.from({ length: 2 }).map((_, i) => <MatchSkeleton key={i} />)}
        </div>
      </div>
    </section>
  );
}

/** People in your network who can get you into a target company. Closes the graph panel. */
function Doors({ doors }: { doors: CompanyDoor[] }) {
  return (
    <div className="flex animate-rise flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-border bg-card px-5 py-3">
      <p className="type-caption flex items-center gap-2 font-medium text-muted-foreground">
        <DoorOpen className="size-4 text-primary" /> Doors into your target companies
      </p>
      <ul className="flex flex-wrap gap-x-6 gap-y-1">
        {doors.slice(0, 3).map((d) => (
          <li key={d.companyId + d.insider.id} className="type-caption">
            <span className="font-medium">{d.companyName}</span>{" "}
            <span className="text-muted-foreground">
              through {d.path.hops.slice(1).map((h) => h.name).join(" → ")}
              {d.insider.current ? "" : ", who used to work there"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
