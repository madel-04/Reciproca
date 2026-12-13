"use client";

import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight, List, Loader2, X } from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import type { Box, View } from "@/lib/graph-layout";
import { doorGroups, doorsThrough, matchesThrough } from "@/lib/introductions";
import { LENSES, WILDCARD_COLOR, type CompanyDoor, type Lens, type Match, type MatchesResponse } from "@/lib/types";
import { cn } from "@/lib/utils";
import { byStrength, topMatchIds, visibleMatches } from "@/lib/visible-matches";
import { wildcardsOf } from "@/lib/wildcards";
import { ContactCard, ContactRow } from "./contact-card";
import { useT, useTr } from "./i18n";
import { LoadingSteps } from "./loading-steps";
import { MatchCard, MatchRow, MatchSkeleton } from "./match-card";
import { Notice } from "./notice";

const UniverseGraph = dynamic(() => import("./universe-graph"), { ssr: false });

export function UniverseScreen(props: {
  /** What they wrote in Goal and Background: the doors box only calls "yours" the companies named there. */
  written: string;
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
  const rootRef = useRef<HTMLElement>(null);
  const seeAllRef = useRef<HTMLButtonElement>(null);
  const view = useView(rootRef);
  const [picked, setPicked] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  /** The bar of connection types can be folded away, for more sky; "See all" stays. */
  const [lensBar, setLensBar] = useState(true);
  // Wide enough: the card opens in a panel on the left and the list in one on the right, both at
  // once, and the map fits between them, so neither covers anyone. Narrower, the card is a sheet at
  // the bottom, and it and the list take turns.
  const docked = useMedia(DOCKED);
  const active = LENSES.filter((l) => props.lensesOn.has(l.id));
  const anyLoading = active.some((l) => props.loading.has(l.id));
  const { first, contacts, matches, wildcards, all, listed, top } = usePeople(props.lensesOn, props.results, props.wildcardOn, anyLoading);
  const failed = active.filter((l) => props.errors[l.id]);
  const t = useT().universe;

  // Nobody is open until they are asked for, and only one person at a time.
  const openMatch = all.find((m) => m.id === picked);
  const openContact = openMatch ? undefined : contacts.find((c) => c.id === picked);
  const open = openMatch ?? openContact ?? null;

  const closeCard = () => {
    // Give the keyboard back to whoever opened the card, unless it has already moved on.
    const hadFocus = !!document.activeElement?.closest("[role=dialog]");
    setPicked(null);
    props.onHighlight(null); // someone pointed at inside the card goes without saying so
    if (!hadFocus || !picked) return;
    const row = rootRef.current?.querySelector<HTMLElement>(`button[data-person="${CSS.escape(picked)}"]`);
    (row ?? seeAllRef.current)?.focus({ preventScroll: true });
  };
  const closeList = () => {
    setListOpen(false);
    props.onHighlight(null); // the row under the pointer goes without saying so
    seeAllRef.current?.focus({ preventScroll: true });
  };
  /** Side by side when there's room: the list stays open while you look at someone. */
  const openCard = (id: string) => {
    setPicked(id);
    if (docked) return;
    setListOpen(false);
    props.onHighlight(null);
  };
  /** From a contact's card to someone they lead to: the row under the pointer goes with the card. */
  const openLead = (id: string) => {
    props.onHighlight(null);
    openCard(id);
  };
  const openList = () => {
    if (!docked) setPicked(null);
    setListOpen(true);
  };
  const pickFromGraph = (id: string | null) => (id && id !== picked ? openCard(id) : closeCard());
  /** Turning a lens off and on again doesn't bring back the card of someone in it. */
  const toggle = (lens: Match["lens"]) => {
    if (openMatch?.lens === lens) setPicked(null);
    if (lens === "wildcard") props.onToggleWildcard();
    else props.onToggleLens(lens);
  };

  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    // The Demo menu and the draft message, outside this screen, close themselves.
    const popup = (e.target as Element).closest?.("[role=dialog], [role=menu]");
    if (e.key !== "Escape" || (popup && !rootRef.current?.contains(popup))) return;
    if (open) closeCard();
    else if (listOpen) closeList();
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => onEscape(e);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const card = openMatch ? (
    <MatchCard match={openMatch} top={top.has(openMatch.id)} onClose={closeCard} onIntro={() => props.onIntro(openMatch)} />
  ) : openContact ? (
    <ContactCard
      contact={openContact}
      leads={matchesThrough(openContact.id, listed)}
      doors={doorGroups(doorsThrough(openContact.id, first?.doors ?? []), props.written, t)}
      top={top}
      loading={anyLoading}
      onClose={closeCard}
      onOpenMatch={openLead}
      onHover={props.onHighlight}
    />
  ) : null;

  return (
    // The graph fills the window, behind the header too. Everything else lies over it, and only
    // what can be clicked stops the pointer from reaching the graph.
    // No blur on this screen: only open sky is behind the glass, and it would slow the camera move.
    <section ref={rootRef} className="relative -mt-(--header-height) h-dvh min-h-[38rem] overflow-hidden md:min-h-[30rem]">
      <UniverseGraph
        meName={first?.me.name ?? t.you}
        contacts={contacts}
        matches={all}
        top={top}
        highlight={props.highlight}
        view={view}
        loading={anyLoading}
        open={open?.id ?? null}
        card={!docked && card}
        onSelect={pickFromGraph}
      />

      <div
        data-view="area"
        className="pointer-events-none absolute inset-x-0 top-(--header-height) bottom-0 flex flex-col gap-3 px-4 pt-3 pb-4 md:px-6 md:pb-5 shorter:pt-2 shorter:md:pb-3"
      >
        {/* In reverse: when they don't fit on one line, the buttons stay on top and the title goes
            below them, in a corner the graph leaves free. */}
        <div className="flex flex-wrap-reverse items-end justify-between gap-x-6 gap-y-3 shorter:gap-y-1.5">
          {/* A phone has no room to spare: there the graph speaks for itself. */}
          <div className="min-w-0 flex-1 basis-60 max-md:sr-only md:pt-1 md:pl-2">
            <div data-view="overlay" className="w-fit max-w-[24.5rem] shorter:max-w-[16.5rem]">
              <h1 className="type-lead">{t.title}</h1>
              <p className="type-caption text-muted-foreground">{t.subtitle}</p>
            </div>
          </div>

          <div data-view="controls" className="pointer-events-auto flex flex-wrap items-center gap-2 max-md:w-full md:ml-auto">
            {/* One bar, with nothing drawn around each lens: with all of them on, which is how it
                starts, five buttons side by side were more noise than the graph. */}
            <div className="glass relative flex flex-wrap items-center rounded-3xl! p-1 backdrop-filter-none! [--fill:85%] max-md:w-full">
              {/* Folds the colour types only: "See all" stays, so the list is always one click away.
                  At their outer edge, pointing the way they go. */}
              <button
                type="button"
                aria-expanded={lensBar}
                aria-controls="lens-bar"
                aria-label={lensBar ? t.hideLenses : t.showLenses}
                title={lensBar ? t.hideLenses : t.showLenses}
                onClick={() => setLensBar((on) => !on)}
                className="type-caption flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-200 hover:bg-foreground/10 hover:text-foreground md:max-xl:px-1"
              >
                {lensBar ? <ChevronRight aria-hidden className="size-4" /> : <ChevronLeft aria-hidden className="size-4" />}
                {!lensBar && <span className="pr-1">{t.showLenses}</span>}
              </button>
              {lensBar && (
              <div id="lens-bar" className="flex items-center max-md:w-full max-md:flex-wrap max-md:justify-center" role="group" aria-label={t.lensesLabel}>
                {/* The lit disc in the middle of the graph. A key, not a lens: your contacts are always there. */}
                {contacts.length > 0 && (
                  <>
                    <p
                      title={t.alreadyKnow}
                      className="type-caption flex h-8 items-center justify-center gap-2 px-3 font-medium whitespace-nowrap text-foreground/90 md:max-xl:px-1.5"
                    >
                      <span aria-hidden className="size-3 shrink-0 rounded-full border border-primary bg-primary/25" />
                      {t.yourNetwork}
                    </p>
                    <span aria-hidden className="mx-1.5 h-5 w-px bg-foreground/15 max-md:hidden md:max-xl:mx-0.5" />
                  </>
                )}
                {LENSES.map((l) => (
                  <Toggle
                    key={l.id}
                    label={t.lenses[l.id]}
                    color={l.color}
                    on={props.lensesOn.has(l.id)}
                    loading={props.loading.has(l.id)}
                    onClick={() => toggle(l.id)}
                  />
                ))}
                {wildcards.length > 0 && (
                  <Toggle
                    label={t.wildcards(wildcards.length)}
                    color={WILDCARD_COLOR}
                    on={props.wildcardOn}
                    onClick={() => toggle("wildcard")}
                  />
                )}
              </div>
              )}
              {(listed.length > 0 || contacts.length > 0 || listOpen) && (
                <>
                  <span aria-hidden className="mx-1.5 h-5 w-px bg-foreground/15 md:max-xl:mx-0.5 max-md:mx-3 max-md:my-1 max-md:h-px max-md:w-full" />
                  <button
                    ref={seeAllRef}
                    type="button"
                    className="type-caption flex h-8 items-center justify-center gap-2 rounded-full px-3 font-semibold whitespace-nowrap text-foreground transition-colors duration-200 hover:bg-foreground/10 max-md:w-full md:max-xl:px-1.5"
                    aria-expanded={listOpen}
                    aria-controls="people-list"
                    onClick={() => (listOpen ? closeList() : openList())}
                  >
                    <List aria-hidden className="size-4 text-muted-foreground md:max-xl:hidden" /> {listOpen ? t.hideList : t.seeAll(listed.length + contacts.length)}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 items-end justify-between gap-4 max-md:flex-col max-md:items-stretch max-md:justify-end">
          {listOpen && (
            <aside
              id="people-list"
              data-view="dock"
              aria-label={t.listLabel}
              className="glass pointer-events-auto flex animate-rise flex-col overflow-hidden p-2 backdrop-filter-none! [--fill:97%] max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:max-h-[62dvh] max-md:rounded-b-none! md:absolute! md:inset-y-0 md:right-0 md:w-[19rem] xl:w-[23rem]"
            >
              <div className="flex shrink-0 items-center justify-between py-1 pr-1 pl-3.5">
                <h2 className="type-card">{t.listTitle(listed.length)}</h2>
                <Button variant="ghost" size="icon" aria-label={t.closeList} onClick={closeList}>
                  <X />
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto rounded-[1.25rem]">
                <ul>
                  {listed.map((m, i) => (
                    <MatchRow
                      key={`${m.lens}:${m.id}`}
                      match={m}
                      index={i}
                      top={top.has(m.id)}
                      open={open?.id === m.id}
                      onOpen={() => openCard(m.id)}
                      onHover={props.onHighlight}
                    />
                  ))}
                </ul>
                {anyLoading && Array.from({ length: 3 }).map((_, i) => <MatchSkeleton key={i} />)}
                {/* The map can't be reached with the keyboard, so your own contacts are here too. */}
                {contacts.length > 0 && (
                  <section aria-labelledby="your-network">
                    <h3 id="your-network" className="type-label px-3.5 pt-4 pb-1 text-muted-foreground">
                      {t.yourNetwork} · {contacts.length}
                    </h3>
                    <ul>
                      {contacts.map((c, i) => (
                        <ContactRow
                          key={c.id}
                          contact={c}
                          index={listed.length + i}
                          leads={matchesThrough(c.id, all).length > 0}
                          open={open?.id === c.id}
                          onOpen={() => openCard(c.id)}
                          onHover={props.onHighlight}
                        />
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </aside>
          )}

          {docked && open && (
            <aside
              key={open.id}
              data-view="dock"
              aria-label={open.name}
              className="glass pointer-events-auto absolute top-0 left-0 flex max-h-full w-[21rem] animate-rise xl:w-[24rem] flex-col overflow-hidden backdrop-filter-none! [--fill:97%]"
            >
              {card}
            </aside>
          )}

          {/* Under the panel when it's open, so it steps aside. */}
          <div data-view="overlay" className={cn("max-w-full md:max-w-[19rem]", docked && open && "md:invisible")}>
            {!!first?.doors.length && <Doors doors={first.doors} written={props.written} />}
          </div>

          {/* What isn't there yet, or couldn't be: in the middle while there is nobody to see, then in
              the corner the graph leaves free. */}
          <div
            data-view="overlay"
            className={cn("pointer-events-auto max-w-full space-y-2 md:w-[19rem] md:empty:w-0", !first && "md:mx-auto", listOpen && "md:mr-[20rem] xl:mr-[24rem]")}
          >
            {active.length === 0 && <Message title={t.allOff}>{t.allOffBody}</Message>}
            {failed.map((l) => (
              <Message
                key={l.id}
                tone="error"
                title={t.lensFailed(t.lenses[l.id])}
                action={{ label: t.tryAgain, onClick: () => props.onRetryLens(l.id) }}
              >
                {props.errors[l.id]}
              </Message>
            ))}
            {active.length > 0 && !anyLoading && !failed.length && matches.length === 0 && (
              <Message title={t.noMatches}>{t.noMatchesBody}</Message>
            )}
            {anyLoading && props.loadingSteps?.length ? (
              <div className="glass relative flex animate-rise items-center gap-3 px-4 py-3 backdrop-filter-none!">
                <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-primary" />
                <LoadingSteps steps={props.loadingSteps} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** A notice with a dark back, so the graph never shows through its text. */
function Message(props: React.ComponentProps<typeof Notice>) {
  return (
    <div className="rounded-[1.25rem] bg-background/85">
      <Notice {...props} />
    </div>
  );
}

/**
 * Who is on screen. Memoised by hand: the camera goes back to showing everyone whenever these
 * change, so opening a card must not change them, or it would undo the user's zoom.
 */
function usePeople(lensesOn: Set<Lens>, results: Partial<Record<Lens, MatchesResponse>>, wildcardOn: boolean, anyLoading: boolean) {
  return useMemo(() => {
    const on = LENSES.map((l) => l.id).filter((id) => lensesOn.has(id));
    const first = on.map((id) => results[id]).find(Boolean) ?? Object.values(results).find(Boolean);
    // 3 per lens; someone already shown under an earlier lens is replaced by that lens's next pick.
    const matches = visibleMatches(on, results);
    const wildcards = wildcardsOf(first);
    const shown = wildcardOn ? wildcards : [];
    return {
      first,
      contacts: first?.contacts ?? [],
      matches,
      wildcards,
      // The graph keeps each lens together; the list goes from strongest to weakest. Wildcards stay
      // last whatever their %: it's Nova's own fit, on a different scale from ours.
      all: [...matches, ...shown],
      listed: [...byStrength(matches), ...shown],
      // Lenses arrive in any order, so wait for all of them before calling anyone a top match.
      top: topMatchIds(anyLoading ? [] : matches),
    };
  }, [lensesOn, results, wildcardOn, anyLoading]);
}

const NO_BOX: Box = { l: 0, r: 0, t: 0, b: 0 };

/** As wide as the graph needs to keep its card off the planets (SHEET_BELOW in universe-graph). */
const DOCKED = "(min-width: 50rem)";

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const m = matchMedia(query);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

/** Measures what lies over the graph (the elements with data-view), so that nobody ends up behind it. */
function useView(rootRef: React.RefObject<HTMLElement | null>): View {
  const [view, setView] = useState<View>({ area: NO_BOX, card: NO_BOX, overlays: [] });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const origin = root.getBoundingClientRect();
      const boxes = (name: string): Box[] =>
        [...root.querySelectorAll(`[data-view="${name}"]`)]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => ({ l: r.left - origin.left, r: r.right - origin.left, t: r.top - origin.top, b: r.bottom - origin.top }));
      const [area = NO_BOX] = boxes("area");
      const [controls = NO_BOX] = boxes("controls");
      // The panels push the map in: the card's from the left, the list's from the right. On a phone
      // the list is a sheet over everything, for a moment; it doesn't move the graph.
      const middle = (area.l + area.r) / 2;
      const docks = boxes("dock").filter((b) => b.r - b.l < (area.r - area.l) / 2);
      const left = Math.max(area.l, ...docks.filter((b) => b.l + b.r < 2 * middle).map((b) => b.r));
      const right = Math.min(area.r, ...docks.filter((b) => b.l + b.r >= 2 * middle).map((b) => b.l));
      const next: View = {
        area: { ...area, l: left, r: right },
        card: { l: left + 12, r: right - 12, t: controls.b + 8, b: area.b - 12 },
        overlays: [controls, ...boxes("overlay")],
      };
      setView((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    const sizes = new ResizeObserver(measure);
    const observe = () => [root, ...root.querySelectorAll("[data-view]")].forEach((el) => sizes.observe(el));
    observe();
    // The list comes and goes.
    const children = new MutationObserver(() => {
      observe();
      measure();
    });
    children.observe(root, { childList: true, subtree: true });
    return () => {
      sizes.disconnect();
      children.disconnect();
    };
  }, [rootRef]);

  return view;
}

function Toggle(props: { label: string; color: string; on: boolean; loading?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      onClick={props.onClick}
      className="type-caption flex h-8 items-center gap-2 rounded-full px-3 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-200 hover:bg-foreground/10 hover:text-foreground aria-pressed:text-foreground/90 md:max-xl:px-1.5"
    >
      {props.loading ? (
        <Loader2 className="size-2 shrink-0 animate-spin" style={{ color: props.color }} strokeWidth={5} />
      ) : (
        <span
          className="size-2 shrink-0 rounded-full transition-[background-color,box-shadow] duration-200"
          style={props.on ? { background: props.color, boxShadow: `0 0 8px ${props.color}80` } : { boxShadow: `inset 0 0 0 1.5px ${props.color}99` }}
        />
      )}
      {props.label}
    </button>
  );
}

/** People in your network who can get you into a company you want to reach. */
function Doors({ doors, written }: { doors: CompanyDoor[]; written: string }) {
  const t = useT().universe;
  const tr = useTr();
  return (
    <div className="glass pointer-events-auto relative animate-rise space-y-3 rounded-3xl! px-4 py-3 backdrop-filter-none! [--fill:85%] shorter:space-y-2 shorter:py-2.5">
      {doorGroups(doors.slice(0, 3), written, t).map((g) => (
        <div key={g.title}>
          <p className="type-caption text-muted-foreground">{g.title}</p>
          <ul className="mt-1.5 space-y-1.5 shorter:mt-1 shorter:space-y-1">
            {g.doors.map((d) => (
              <li key={d.companyId + d.insider.id}>
                <span className="type-body block leading-snug font-semibold">{tr(d.companyName)}</span>
                <span className="type-caption block text-muted-foreground">
                  {t.through(d.path.hops.slice(1).map((h) => h.name).join(" → "))}
                  {d.insider.current ? "" : t.usedToWork}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
