// What one of your own contacts can do for this goal: who they can introduce you to, and which
// of your target companies they are a door into. Used by their card on the Universe screen.
import { splitByNamed } from "./company-names";
import type { CompanyDoor, Match } from "./types";

/** The matches whose path from you goes through this contact, in the order given. */
export function matchesThrough(contactId: string, matches: Match[]): Match[] {
  return matches.filter((m) => {
    const hops = m.warmPath?.hops ?? [];
    return hops.length === 3 && hops[1].id === contactId;
  });
}

/**
 * The doors this contact opens: they work or worked there themselves, or they know someone who
 * did. The best path to an insider you know can go through someone else, so both are checked.
 */
export function doorsThrough(contactId: string, doors: CompanyDoor[]): CompanyDoor[] {
  return doors.filter((d) => d.insider.id === contactId || (d.path.hops.length === 3 && d.path.hops[1].id === contactId));
}

/**
 * Doors under their heading. The companies come from the survey, so only those the user wrote in
 * Goal or Background (`written`) are "your target companies"; the rest are listed apart, saying so.
 */
export function doorGroups(
  doors: CompanyDoor[],
  written: string,
  titles: { doors: string; doorsSurvey: string },
): { title: string; doors: CompanyDoor[] }[] {
  const { named, unnamed } = splitByNamed(written, doors, (d) => d.companyName);
  return [
    { title: titles.doors, doors: named },
    { title: titles.doorsSurvey, doors: unnamed },
  ].filter((g) => g.doors.length > 0);
}
