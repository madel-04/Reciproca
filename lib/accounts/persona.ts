// Filling a profile from one of the kit's people: the "Start as a real person" list on the Goal
// screen, so a demo account can be the same person the search runs as.
import { DEMO_EXAMPLE, EXAMPLES } from "../examples";
import type { Profile as DatasetProfile } from "../types";
import type { ProfileInput } from "./validation";

/** The people a profile can be filled from: id and "Name · about" label. */
export const PERSONA_CHOICES: { id: string; label: string }[] = [DEMO_EXAMPLE, ...EXAMPLES]
  .filter((e, i, all) => all.findIndex((x) => x.personaId === e.personaId) === i)
  .map((e) => ({ id: e.personaId, label: e.label }));

export const isPersonaChoice = (id: string) => PERSONA_CHOICES.some((c) => c.id === id);

/** A dataset person's facts, as profile fields. Lists keep the profile form's limits. */
export function profileFromPersona(p: DatasetProfile): ProfileInput {
  return {
    name: p.name,
    headline: p.role,
    city: p.city,
    sector: p.sector,
    about: p.summary.slice(0, 1000),
    skills: p.transferable_skills.slice(0, 20),
    canHelpWith: p.can_help_with.slice(0, 10),
    goals: p.goals.slice(0, 10),
    linkedin: "",
    personaId: p.id,
  };
}
