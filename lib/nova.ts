// Nova Recruiter stub. Returns a mock wildcard profile from outside the dataset.
// TODO: replace with a call to the Nova Recruiter MCP server.
import type { Gap, Match } from "./types";

const MOCKS = [
  {
    id: "NOVA-001",
    name: "Inés R.",
    role: "Head of expansion at a boutique hotel group",
    city: "Lisbon",
    area: "Hostelería, turismo y ocio",
    angle: "opened 6 hotels in cities where she knew nobody, and hires through people, not portals",
  },
  {
    id: "NOVA-002",
    name: "Daniel O.",
    role: "Community lead turned operations director",
    city: "Málaga",
    area: "Tecnología",
    angle: "built a local professional community from zero after relocating, then turned it into a job",
  },
  {
    id: "NOVA-003",
    name: "Marta S.",
    role: "Former nurse, now L&D manager at a hospital group",
    city: "Valencia",
    area: "Salud",
    angle: "moved from clinical work into training and knows how people break into teaching roles",
  },
];

export function getNovaProfile(id: string) {
  return MOCKS.find((m) => m.id === id);
}

/** Pick a wildcard deterministically from the goal so the demo is stable. */
export async function findWildcard(input: { goal: string; gaps: Gap[]; personaId?: string | null }): Promise<Match> {
  const text = `${input.goal} ${input.gaps.map((g) => g.title).join(" ")}`.toLowerCase();
  const pick =
    /teach|docen|train|nurse|enfermer/.test(text) ? MOCKS[2] :
    /hotel|architect|arquitect|touris|turism/.test(text) ? MOCKS[0] :
    MOCKS[1];
  return {
    id: pick.id,
    name: pick.name,
    role: pick.role,
    city: pick.city,
    area: pick.area,
    lens: "wildcard",
    why: `Outside your network entirely: ${pick.angle}.`,
    warmPath: null,
    source: "nova",
    score: null, // outside the dataset: no evidence to score
    giveBack: null, // no survey answers to match an offer against
  };
}
