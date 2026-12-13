// What the loading states say (#16). Each line describes a step the server really takes,
// in the order it takes them, and only when that step applies. The UI shows them one after
// another on a timer and keeps the last one until the answer arrives. In Demo mode nothing
// is computed, so it says so in one line instead. The words are in lib/i18n.ts, one set per
// page language; each function takes the page's set (English when none is given).
import { MESSAGES, type Messages } from "./i18n";
import type { Lens } from "./types";

type Words = Messages["loading"];
const EN = MESSAGES.en.loading;

/** Demo mode: the results were saved earlier, nothing runs now. */
export const demoStep = (personaName?: string | null, w: Words = EN) => w.demo(personaName);

/** Goal → Gaps: one Claude call that reads the goal, what they have, the files they attached and (for a persona) their survey and network. */
export function gapsSteps(opts: { persona: boolean; files?: boolean; demo?: { name?: string | null } | null }, w: Words = EN): string[] {
  if (opts.demo) return [demoStep(opts.demo.name, w)];
  return [w.readingGoal, ...(opts.files ? [w.readingFiles] : []), ...(opts.persona ? [w.checkingSurvey] : []), w.comparing];
}

/**
 * Gaps → Universe, per lens: score every profile in code, compute warm paths (persona only),
 * one Claude ranking per lens, then the Nova search for wildcards (only when Nova is set up).
 */
export function universeSteps(
  opts: {
    lenses: Lens[];
    persona: boolean;
    novaLive: boolean;
    demo?: { name?: string | null } | null;
  },
  w: Words = EN,
): string[] {
  if (opts.demo) return [demoStep(opts.demo.name, w)];
  return [
    w.scoring,
    ...(opts.persona ? [w.reach] : []),
    ...opts.lenses.map((l) => w.lens[l]),
    ...(opts.novaLive ? [w.nova] : []),
  ];
}

/** Intro: one Claude call. */
export function introSteps(
  opts: {
    target: string;
    via?: string | null;
    giveBack?: boolean;
    shorter?: boolean;
    /** Changing the draft in some other way they asked for. */
    rewrite?: boolean;
    /** The same draft in another language. */
    translate?: boolean;
    reconnect?: boolean;
    /** This message is one of the demo's saved ones (any other change to it runs live). */
    demo?: boolean;
  },
  w: Words = EN,
): string[] {
  if (opts.translate) return [w.translate];
  if (opts.demo) return [opts.shorter ? w.savedShorter : w.savedMessage];
  if (opts.shorter) return [w.shorter];
  if (opts.rewrite) return [w.rewrite];
  if (opts.reconnect) return [w.hello(opts.target)];
  const first = opts.via ? w.writingVia(opts.via, opts.target) : w.writingTo(opts.target);
  return opts.giveBack ? [first, w.offerLast] : [first];
}
