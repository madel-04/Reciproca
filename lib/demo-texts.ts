// Every text the screens translate with tr() (components/i18n.ts) for a demo bundle and the
// example personas: what `npm run translate-demo` translates ahead of time into data/i18n, so the
// demo shows in any page language at once, with no Claude call. Keep in step with the screens.
import { DEMO_EXAMPLE, EXAMPLES } from "./examples";
import { hopCaption } from "./hop-label";
import { splitOverlooked } from "./overlooked";
import type { DemoBundle, Match } from "./types";

function matchTexts(m: Match): string[] {
  const hops = m.warmPath?.hops ?? [];
  return [m.why, m.role, m.giveBack ?? "", ...hops.slice(1).map((h) => hopCaption(h) ?? "")];
}

/** The saved drafts of one bundle, when the page can be in a language they aren't written in. */
export const draftTexts = (b: DemoBundle): string[] => Object.values(b.intros).flatMap((i) => [i.message, i.shorter]);

/** The texts of one bundle. The saved drafts only when asked: they are in the persona's language already. */
export function bundleTexts(b: DemoBundle, opts: { intros: boolean }): string[] {
  const o = splitOverlooked(b.gaps.overlooked);
  const lenses = Object.values(b.matches).filter((r) => r != null);
  return [
    b.goal,
    b.have,
    ...b.gaps.gaps.flatMap((g) => [g.title, g.why]),
    ...(o.what ? [o.what, o.rest] : [o.lead]),
    ...lenses.flatMap((r) => [
      ...r.matches.flatMap(matchTexts),
      ...(r.wildcards ?? (r.wildcard ? [r.wildcard] : [])).flatMap(matchTexts),
      ...r.contacts.flatMap((c) => [c.role, c.label ?? ""]),
      ...r.doors.map((d) => d.companyName),
    ]),
    ...(opts.intros ? draftTexts(b) : []),
  ];
}

/** The example personas: what they do (after the name in the menus), their goal and what they have. */
export function exampleTexts(): string[] {
  return [DEMO_EXAMPLE, ...EXAMPLES].flatMap((ex) => [ex.label.split(" · ").slice(1).join(" · "), ex.goal, ex.have]);
}

/** Without repeats or blanks, in a stable order. */
export const uniqueTexts = (texts: string[]) => [...new Set(texts.filter((t) => t.trim()))];
