"use client";

import { ArrowRight, ChevronDown, Gift, Star, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { hopCaption } from "@/lib/hop-label";
import { matchPercent } from "@/lib/graph-layout";
import { LENSES, WILDCARD_COLOR, type Match } from "@/lib/types";
import type { Messages } from "@/lib/i18n";
import { useT, useTr } from "./i18n";
import { Planet } from "./planet";

/** The lens's colour (its English label is for code; the screen says it in the page's language). */
export function lensMeta(m: Match) {
  if (m.lens === "wildcard") return { label: "Wildcard from Nova", color: WILDCARD_COLOR };
  const l = LENSES.find((x) => x.id === m.lens)!;
  return { label: l.label, color: l.color };
}

/** What a match's % means, in a sentence. It depends on who worked it out (matchStrengths, or Nova). */
function fitNote(m: Match, t: Messages): string | undefined {
  const pct = matchPercent(m.score);
  if (!pct) return undefined;
  if (m.lens === "wildcard" || m.source === "nova") return t.match.fitNova;
  const type = t.universe.lenses[m.lens];
  return pct === "100%" ? t.match.fitBest(type) : t.match.fitOurs(pct, type);
}

/** One person in the list, on a single line. Choosing them opens their card next to their planet. */
export function MatchRow(props: {
  match: Match;
  /** One of the strongest matches, the ones that glow in the graph. */
  top: boolean;
  /** Their card is the one that's open. */
  open: boolean;
  /** Position in the list, for the staggered entrance. */
  index: number;
  onOpen: () => void;
  onHover: (id: string | null) => void;
}) {
  const { match, top, ...row } = props;
  return (
    <PersonRow id={match.id} tone={lensMeta(match).color} {...row}>
      <Who match={match} top={top} truncate />
    </PersonRow>
  );
}

/** A row of the list: a match, or one of your contacts (contact-card.tsx). */
export function PersonRow(props: {
  id: string;
  tone: string;
  index: number;
  open: boolean;
  onOpen: () => void;
  onHover: (id: string | null) => void;
  children: React.ReactNode;
}) {
  return (
    <li style={{ "--tone": props.tone, "--i": props.index } as React.CSSProperties} className="animate-rise">
      <button
        type="button"
        data-person={props.id}
        aria-haspopup="dialog"
        aria-expanded={props.open}
        onClick={props.onOpen}
        onMouseEnter={() => props.onHover(props.id)}
        onMouseLeave={() => props.onHover(null)}
        onFocus={() => props.onHover(props.id)}
        onBlur={() => props.onHover(null)}
        className="flex w-full items-center gap-3.5 rounded-[1.25rem] px-3.5 py-2 text-left -outline-offset-2 transition-colors duration-200 hover:bg-foreground/5 aria-expanded:bg-foreground/9"
      >
        {props.children}
      </button>
    </li>
  );
}

/** Everything about one person: why they matter, what to offer them and how to reach them. */
export function MatchCard(props: { match: Match; top: boolean; onClose: () => void; onIntro: () => void }) {
  const m = props.match;
  const hops = m.warmPath?.hops ?? [];
  const titleId = `match-${m.id}`;
  const messages = useT();
  const t = messages.match;
  const fit = fitNote(m, messages);
  const tr = useTr();

  return (
    <CardFrame
      titleId={titleId}
      tone={lensMeta(m).color}
      onClose={props.onClose}
      who={<Who match={m} top={props.top} titleId={titleId} />}
      action={
        <Button className="mx-4 mb-4 h-10 w-fit px-5 max-md:w-auto shorter:mb-3" onClick={props.onIntro}>
          {t.draft} <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />
        </Button>
      }
    >
      {fit && <p className="type-caption text-muted-foreground">{fit}</p>}
      <p className="type-body text-foreground/90">{tr(m.why)}</p>
      {/* key: each person's chip starts closed. */}
      {m.giveBack && <WhyReply key={m.id} text={tr(m.giveBack)} />}
      <dl className="grid grid-cols-[2fr_3fr] gap-x-4">
        <Fact label={t.city}>{m.city}</Fact>
        <Fact label={t.path}>
          {hops.length
            ? `${t.you} → ${hops
                .slice(1)
                .map((h) => {
                  const detail = hopCaption(h);
                  return detail ? `${h.name} (${tr(detail)})` : h.name;
                })
                .join(" → ")} (${t.strength[m.warmPath!.strength]})`
            : m.source === "nova"
              ? t.viaNovaRecruiter
              : t.writeDirectly}
        </Fact>
      </dl>
    </CardFrame>
  );
}

/** What every card shares, a match's or a contact's: who it is about on top, and the ✕. */
export function CardFrame(props: {
  titleId: string;
  tone: string;
  who: React.ReactNode;
  /** The button at the bottom. */
  action?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const t = useT().match;

  // The graph can't hold the keyboard's focus, so the card takes it as it opens.
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={props.titleId}
      tabIndex={-1}
      style={{ "--tone": props.tone } as React.CSSProperties}
      className="flex min-h-0 flex-col rounded-[inherit] outline-none"
    >
      <div className="flex items-start gap-3.5 p-4 pr-13 pb-0 shorter:pt-3">{props.who}</div>
      <Button variant="ghost" size="icon" className="absolute top-3 right-3 z-1" aria-label={t.close} onClick={props.onClose}>
        <X />
      </Button>
      {/* If it doesn't all fit, this part scrolls; their name and the button always show. */}
      <div className="min-h-0 space-y-3.5 overflow-y-auto p-4 max-md:space-y-2.5 max-md:py-3 shorter:space-y-2.5 shorter:py-2.5">
        {props.children}
      </div>
      {props.action}
    </div>
  );
}

/**
 * Their planet, name and role, in the list and on their card. Only the card has their %, where a
 * line says what it means; the list already goes from strongest to weakest.
 */
function Who({ match: m, top, titleId, truncate }: { match: Match; top: boolean; titleId?: string; truncate?: boolean }) {
  const t = useT().match;
  const tr = useTr();
  return (
    <>
      <Planet id={m.id} color={lensMeta(m).color} size={truncate ? 22 : 30} ringed={m.lens === "wildcard"} className="mx-0.5" />
      <span className="min-w-0 flex-1">
        <span className={cn("flex items-center gap-x-2", !truncate && "flex-wrap")}>
          <span id={titleId} className={cn("type-card", truncate && "truncate")}>
            {m.name}
          </span>
          {top && (
            <span className="type-caption flex shrink-0 items-center gap-1 rounded-full bg-foreground/14 px-2 leading-5 font-semibold">
              <Star aria-hidden className="size-3 fill-current" /> {t.top}
            </span>
          )}
          {m.source === "nova" && (
            <span className="type-label shrink-0 rounded-full border border-(--tone)/40 px-2 py-px text-(--tone)">{t.viaNova}</span>
          )}
        </span>
        <span className={cn("type-caption block font-normal text-muted-foreground", truncate && "truncate")}>{tr(m.role)}</span>
      </span>
      {(!truncate || m.lens === "wildcard") && (
        <span className="type-body font-semibold text-(--tone) tabular-nums">{(!truncate && matchPercent(m.score)) || t.wildcard}</span>
      )}
    </>
  );
}

/**
 * What the user can offer this person, behind a small chip so the card stays light. A gift,
 * not a star (stars mean top matches) and not an "i" (nobody clicks it): it says what it opens.
 */
function WhyReply({ text }: { text: string }) {
  const t = useT().match;
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="type-caption flex w-fit items-center gap-1.5 rounded-full border border-(--tone)/35 px-2.5 py-1 font-medium text-(--tone) transition-colors outline-none hover:bg-(--tone)/10 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-(--tone)/12"
      >
        <Gift aria-hidden className="size-3.5" />
        {t.whyReply}
        <ChevronDown aria-hidden className={cn("size-3 opacity-70 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <p id={id} className="type-caption mt-1.5 animate-rise text-pretty text-foreground/90">
          <span className="font-semibold text-(--tone)">{t.offer}:</span> {text}
        </p>
      )}
    </div>
  );
}

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border pt-2">
      <dt className="type-label text-muted-foreground">{label}</dt>
      <dd className="type-body mt-0.5 font-medium">{children}</dd>
    </div>
  );
}

export function MatchSkeleton() {
  return (
    <div className="flex items-center gap-3.5 px-3.5 py-2.5">
      <Skeleton className="mx-0.5 size-[22px] rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-48" />
      </div>
    </div>
  );
}
