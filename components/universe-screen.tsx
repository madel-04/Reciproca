"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { LENSES, WILDCARD_COLOR, type CompanyDoor, type Lens, type Match, type MatchesResponse } from "@/lib/types";
import { byStrength, topMatchIds, visibleMatches } from "@/lib/visible-matches";
import { wildcardsOf } from "@/lib/wildcards";
import { LoadingSteps } from "./loading-steps";
import { MatchCard, MatchSkeleton } from "./match-card";
import { Notice } from "./notice";

const UniverseGraph = dynamic(() => import("./universe-graph"), { ssr: false });

export function UniverseScreen(props: {
  lensesOn: Set<Lens>;
  results: Partial<Record<Lens, MatchesResponse>>;
  loading: Set<Lens>;
  /** What to say while lenses load (lib/loading-copy.ts). */
  loadingSteps?: string[];
  errors: Partial<Record<Lens, string>>;
  highlight: string | null;
  onToggleLens: (l: Lens) => void;
  onRetryLens: (l: Lens) => void;
  wildcardOn: boolean;
  onToggleWildcard: () => void;
  onHighlight: (id: string | null) => void;
  onIntro: (m: Match) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const active = LENSES.filter((l) => props.lensesOn.has(l.id));
  const first = active.map((l) => props.results[l.id]).find(Boolean) ?? Object.values(props.results).find(Boolean);

  // 3 per lens; someone already shown under an earlier lens is replaced by that lens's next pick.
  const matches = visibleMatches(active.map((l) => l.id), props.results);
  const wildcards = wildcardsOf(first);
  const shownWildcards = props.wildcardOn ? wildcards : [];
  const all = [...matches, ...shownWildcards];
  const anyLoading = active.some((l) => props.loading.has(l.id));
  // The graph keeps each lens together; the list goes from strongest to weakest. Wildcards stay
  // last whatever their %: it's Nova's own fit, on a different scale from ours.
  const listed = [...byStrength(matches), ...shownWildcards];
  // Lenses arrive in any order, so wait for all of them before calling anyone a top match.
  const top = topMatchIds(anyLoading ? [] : matches);
  const failed = active.filter((l) => props.errors[l.id]);

  // One person is always open: the one picked, or the strongest, once every lens has arrived.
  const pickedHere = all.some((m) => m.id === picked) ? picked : null;
  const openId = pickedHere ?? (anyLoading ? null : listed[0]?.id);

  const pickFromGraph = (id: string | null) => {
    setPicked(id);
    if (id)
      listRef.current
        ?.querySelector(`[data-match="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  // Someone picked near the end of the list opens below its edge, so once they are open, bring them into view.
  const showPicked = (e: React.TransitionEvent) => {
    const card = (e.target as Element).closest<HTMLElement>("[data-match]");
    if (e.propertyName === "grid-template-rows" && picked && card?.dataset.match === picked)
      card.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  return (
    // On desktop the screen fits the window: the graph stays put and only the list scrolls.
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col gap-4 px-4 pt-4 pb-4 shorter:pt-2.5 lg:h-[calc(100dvh-var(--header-height))] lg:min-h-[25rem] lg:flex-none lg:flex-row lg:px-6 lg:pb-5 lg:shorter:pb-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="space-y-1.5 pt-2 shorter:space-y-0.5 shorter:pt-0.5 lg:pl-2">
          <h1 className="type-screen">People who already solved it.</h1>
          <p className="type-body text-muted-foreground">The closer they orbit, the stronger the match. Top matches glow.</p>
        </div>
        <div className="relative h-[26rem] min-h-0 [mask-image:linear-gradient(transparent,black_0.75rem,black_calc(100%-0.75rem),transparent)] lg:h-auto lg:flex-1">
          <UniverseGraph
            meName={first?.me.name ?? "You"}
            contacts={first?.contacts ?? []}
            matches={all}
            top={top}
            highlight={props.highlight ?? pickedHere}
            onSelect={pickFromGraph}
          />
        </div>
        {!!first?.doors.length && <Doors doors={first.doors} />}
      </div>

      {/* No blur on this screen: only open sky is behind the glass, and it would slow the camera move. */}
      <div className="glass relative flex min-h-0 flex-col p-2 backdrop-filter-none! lg:w-[25rem] xl:w-[27rem]">
        <div className="grid shrink-0 grid-cols-2 gap-1 rounded-[1.375rem] bg-foreground/6 p-1" role="group" aria-label="Lenses">
          {LENSES.map((l) => (
            <Toggle
              key={l.id}
              label={l.label}
              color={l.color}
              on={props.lensesOn.has(l.id)}
              loading={props.loading.has(l.id)}
              onClick={() => props.onToggleLens(l.id)}
            />
          ))}
          {wildcards.length > 0 && (
            <Toggle
              label={wildcards.length > 1 ? `Wildcards (${wildcards.length})` : "Wildcard"}
              color={WILDCARD_COLOR}
              on={props.wildcardOn}
              onClick={props.onToggleWildcard}
            />
          )}
        </div>

        <div
          ref={listRef}
          onTransitionEnd={showPicked}
          className="mt-2 min-h-0 flex-1 rounded-[1.25rem] lg:overflow-y-auto lg:pb-6 lg:[mask-image:linear-gradient(black_calc(100%-2.5rem),transparent)]"
        >
          <div className="space-y-2 not-empty:pb-2">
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
          </div>
          {listed.map((m, i) => (
            <MatchCard
              key={`${m.lens}:${m.id}`}
              match={m}
              index={i}
              top={top.has(m.id)}
              open={openId === m.id}
              active={props.highlight === m.id}
              onOpen={() => setPicked(m.id)}
              onHover={props.onHighlight}
              onIntro={() => props.onIntro(m)}
            />
          ))}
          {anyLoading && props.loadingSteps?.length ? <LoadingSteps steps={props.loadingSteps} className="px-3.5 pt-2" /> : null}
          {anyLoading && Array.from({ length: 3 }).map((_, i) => <MatchSkeleton key={i} />)}
        </div>
      </div>
    </section>
  );
}

function Toggle(props: { label: string; color: string; on: boolean; loading?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      onClick={props.onClick}
      className="type-caption flex items-center justify-center gap-2 rounded-full px-2.5 py-1.5 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-200 hover:text-foreground aria-pressed:bg-foreground/14 aria-pressed:text-foreground"
    >
      {props.loading ? (
        <Loader2 className="size-2.5 animate-spin" style={{ color: props.color }} strokeWidth={4} />
      ) : (
        <span
          className="size-2.5 rounded-full border-2 transition-colors"
          style={{ borderColor: props.color, background: props.on ? props.color : "transparent" }}
        />
      )}
      {props.label}
    </button>
  );
}

/** People in your network who can get you into a target company. */
function Doors({ doors }: { doors: CompanyDoor[] }) {
  return (
    <div className="glass relative flex animate-rise flex-wrap backdrop-filter-none! items-center gap-x-8 gap-y-2 px-5 py-3 shorter:gap-x-4 shorter:py-2.5">
      <p className="type-caption max-w-[8rem] shorter:max-w-[5.5rem] shorter:leading-tight text-muted-foreground">Doors into your target companies</p>
      <ul className="flex flex-1 flex-wrap gap-x-8 gap-y-2 shorter:gap-y-0">
        {doors.slice(0, 3).map((d) => (
          <li key={d.companyId + d.insider.id} className="shorter:flex shorter:items-baseline shorter:gap-2">
            <span className="type-card block shorter:text-[0.8125rem] shorter:whitespace-nowrap">{d.companyName}</span>
            <span className="type-caption block text-muted-foreground">
              Through {d.path.hops.slice(1).map((h) => h.name).join(" → ")}
              {d.insider.current ? "" : ", who used to work there"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
