// What the loading states say (#16). Each line describes a step the server really takes,
// in the order it takes them, and only when that step applies. The UI shows them one after
// another on a timer and keeps the last one until the answer arrives. In Demo mode nothing
// is computed, so it says so in one line instead.
import type { Lens } from "./types";

const LENS_STEP: Record<Lens, string> = {
  other: "Finding who solved this in other industries…",
  been: "Finding who's been where you are…",
  unusual: "Finding who took an unusual route…",
  comp: "Finding who has what you're missing — and needs what you offer…",
};

/** Demo mode: the results were saved earlier, nothing runs now. */
export const demoStep = (personaName?: string | null) =>
  `Loading saved results${personaName ? ` for ${personaName}` : ""}…`;

/** Goal → Gaps: one Claude call that reads the goal, what they have and (for a persona) their survey and network. */
export function gapsSteps(opts: { persona: boolean; demo?: { name?: string | null } | null }): string[] {
  if (opts.demo) return [demoStep(opts.demo.name)];
  return [
    "Reading your goal and what you already have…",
    ...(opts.persona ? ["Checking your survey answers and your network…"] : []),
    "Comparing your goal with what you already have…",
  ];
}

/**
 * Gaps → Universe, per lens: score every profile in code, compute warm paths (persona only),
 * one Claude ranking per lens, then the Nova search for wildcards (only when Nova is set up).
 */
export function universeSteps(opts: {
  lenses: Lens[];
  persona: boolean;
  novaLive: boolean;
  demo?: { name?: string | null } | null;
}): string[] {
  if (opts.demo) return [demoStep(opts.demo.name)];
  return [
    "Scoring 200 career histories against your gaps…",
    ...(opts.persona ? ["Checking who you can reach through your contacts…"] : []),
    ...opts.lenses.map((l) => LENS_STEP[l]),
    ...(opts.novaLive ? ["Asking Nova for people outside the network…"] : []),
  ];
}

/** Intro: one Claude call. */
export function introSteps(opts: {
  target: string;
  via?: string | null;
  giveBack?: boolean;
  shorter?: boolean;
  /** Changing the draft in some other way they asked for. */
  rewrite?: boolean;
  reconnect?: boolean;
  /** This message is one of the demo's saved ones (any other change to it runs live). */
  demo?: boolean;
}): string[] {
  if (opts.demo) return [opts.shorter ? "Loading the saved shorter version…" : "Loading the saved message…"];
  if (opts.shorter) return ["Making it shorter…"];
  if (opts.rewrite) return ["Rewriting it with your change…"];
  if (opts.reconnect) return [`Writing a hello to ${opts.target}, no favours asked…`];
  const first = opts.via ? `Writing to ${opts.via} about ${opts.target}…` : `Writing your message to ${opts.target}…`;
  return opts.giveBack ? [first, "Opening with what you can offer…"] : [first];
}
