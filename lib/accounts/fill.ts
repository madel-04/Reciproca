// Filling things in from what we already know about someone: their profile from their CV, and
// the first two questions (what they want, what they have) from their profile. No server code
// here, so the profile page and the Goal screen can both use it.
import { isLinkedInUrl, splitLines, type ProfileField, type ProfileInput } from "./validation";

/** What a CV can tell us, in the profile's own shape. Empty when the CV doesn't say. */
export type CvFields = {
  name: string;
  headline: string;
  city: string;
  sector: string;
  about: string;
  skills: string[];
  canHelpWith: string[];
  goals: string[];
  linkedin: string;
};

type TextField = "name" | "headline" | "city" | "sector" | "about";
type ListField = "skills" | "canHelpWith" | "goals";

// The same limits as ProfileSchema, so whatever comes from a CV can be saved as it is.
const TEXT_MAX: Record<TextField, number> = { name: 80, headline: 120, city: 80, sector: 80, about: 1000 };
const LIST_MAX: Record<ListField, [items: number, length: number]> = {
  skills: [20, 60],
  canHelpWith: [10, 160],
  goals: [10, 160],
};

/** Cut to a length, at a word if one ends near enough. */
function cut(s: string, max: number): string {
  const v = s.replace(/\s+/g, " ").trim();
  if (v.length <= max) return v;
  const head = v.slice(0, max);
  const space = head.lastIndexOf(" ");
  return (space > max * 0.6 ? head.slice(0, space) : head).replace(/[\s,;:.-]+$/, "");
}

const cleanList = (items: string[], [maxItems, maxLength]: [number, number]) =>
  splitLines(items.map((i) => cut(i, maxLength)).join("\n")).slice(0, maxItems);

/** Fits what Claude read to the profile's limits, and drops a LinkedIn link that isn't one. */
export function cleanCvFields(raw: CvFields): CvFields {
  const linkedin = raw.linkedin.trim();
  return {
    name: cut(raw.name, TEXT_MAX.name),
    headline: cut(raw.headline, TEXT_MAX.headline),
    city: cut(raw.city, TEXT_MAX.city),
    sector: cut(raw.sector, TEXT_MAX.sector),
    // Keep its paragraphs: only trim it.
    about: raw.about.trim().slice(0, TEXT_MAX.about).trim(),
    skills: cleanList(raw.skills, LIST_MAX.skills),
    canHelpWith: cleanList(raw.canHelpWith, LIST_MAX.canHelpWith),
    goals: cleanList(raw.goals, LIST_MAX.goals),
    linkedin: linkedin.length <= 200 && isLinkedInUrl(linkedin) ? linkedin : "",
  };
}

/** The profile form's values: every field as its text, lists one item per line. */
export type ProfileValues = Record<ProfileField, string>;

/**
 * Adds a CV to the profile without overwriting anyone: an empty field takes the CV's answer, a
 * list gains the CV's items it doesn't have yet (up to its limit). Says which fields changed.
 */
export function mergeCvFields(values: ProfileValues, cv: CvFields): { values: ProfileValues; filled: ProfileField[] } {
  const next = { ...values };
  const filled: ProfileField[] = [];
  for (const f of ["name", "headline", "city", "sector", "about", "linkedin"] as const) {
    if (!next[f].trim() && cv[f]) {
      next[f] = cv[f];
      filled.push(f);
    }
  }
  for (const f of ["skills", "canHelpWith", "goals"] as const) {
    const have = splitLines(next[f]);
    const known = new Set(have.map((i) => i.toLowerCase()));
    const added = cv[f].filter((i) => !known.has(i.toLowerCase())).slice(0, Math.max(0, LIST_MAX[f][0] - have.length));
    if (added.length) {
      next[f] = [...have, ...added].join("\n");
      filled.push(f);
    }
  }
  return { values: next, filled };
}

/** The parts of a profile the first two questions can use. */
export type MyProfile = Pick<ProfileInput, "headline" | "city" | "sector" | "about" | "skills" | "canHelpWith" | "goals">;

/**
 * A profile as answers to "What are you trying to achieve?" and "What do you already have?".
 * Empty when the profile has nothing for that question.
 */
export function profileAnswers(p: MyProfile, labels: { skills: string; canHelpWith: string }): { goal: string; have: string } {
  const role = [p.headline, p.sector, p.city].map((s) => s.trim()).filter(Boolean).join(" · ");
  const have = [
    role,
    p.about.trim(),
    p.skills.length ? `${labels.skills}: ${p.skills.join(", ")}` : "",
    p.canHelpWith.length ? `${labels.canHelpWith}: ${p.canHelpWith.join("; ")}` : "",
  ].filter(Boolean);
  return { goal: p.goals.join("; "), have: have.join("\n") };
}
