// Core product logic shared by the API routes and scripts/build-demo.ts. Server-only.
import { z } from "zod";
import { askJSON, askText, hasApiKey } from "./claude";
import { getPersona, getProfile, personaContext } from "./data";
import { contactsOf, doorsToCompanies, warmPath } from "./graph";
import { shortlist } from "./match";
import { findWildcard } from "./nova";
import type { Gap, GapsResponse, Lens, Match, MatchesResponse } from "./types";

// ---------- Gaps ----------

const GapsSchema = z.object({
  gaps: z
    .array(
      z.object({
        type: z.enum(["people", "knowledge", "visibility", "access", "skill"]),
        title: z.string().describe("Max 8 words, concrete."),
        why: z.string().describe("One sentence, max 20 words, grounded in what they told us."),
      }),
    )
    .describe("3 or 4 gaps, most important first."),
  overlooked: z
    .string()
    .describe("One sentence starting with 'You might be overlooking' — a non-obvious angle or asset they already have."),
});

const GAPS_SYSTEM = `You are a sharp, warm career strategist inside a networking app.
Given someone's goal and what they already have, name the 3-4 gaps between the two that other people could help close.
Gap types: people (who they need to know), knowledge (what they need to learn from someone who's done it),
visibility (who needs to know about them), access (doors into specific companies/rooms), skill (a capability to build).
Be specific to this person; no generic advice. Plain English, no buzzwords.`;

export async function getGaps(input: { goal: string; have: string; personaId?: string | null }): Promise<GapsResponse> {
  const ctx = input.personaId ? personaContext(input.personaId) : "";
  const out = await askJSON(GapsSchema, {
    system: GAPS_SYSTEM,
    user: [
      `Goal: ${input.goal}`,
      `What they already have: ${input.have || "(not specified)"}`,
      ctx ? `\nTheir real survey data (Spanish, use it as evidence):\n${ctx}` : "",
    ].join("\n"),
  });
  return {
    gaps: out.gaps.slice(0, 4).map((g, i) => ({ ...g, id: `g${i + 1}` })),
    overlooked: out.overlooked,
  };
}

// ---------- Matches ----------

const RerankSchema = z.object({
  picks: z
    .array(z.object({ id: z.string(), why: z.string().describe("One sentence, max 25 words, specific to the user's goal.") }))
    .describe("Exactly 3 picks, best first, ids from the candidate list only."),
});

const LENS_BRIEF: Record<Lens, string> = {
  other: "people from OTHER industries who solved the same underlying problem",
  been: "people who have BEEN THERE: lived a situation very similar to the user's",
  unusual: "people with UNUSUAL career paths whose route the user could learn from",
};

export async function getMatches(input: {
  goal: string;
  gaps: Gap[];
  lens: Lens;
  personaId?: string | null;
}): Promise<MatchesResponse> {
  const { personaId, lens } = input;
  const me = personaId ? getProfile(personaId) : undefined;
  const candidates = shortlist({ lens, goal: input.goal, gaps: input.gaps, personaId, limit: 15 });

  let picks: { id: string; why: string }[] = [];
  if (hasApiKey() && candidates.length) {
    try {
      const list = candidates
        .map(
          ({ profile: p }) =>
            `${p.id} | ${p.name} | ${p.role} | ${p.area} | ${p.city} | ${p.summary} | solved: ${p.problems_solved.join("; ")} | pivots: ${p.career_pivots.join("; ") || "-"}`,
        )
        .join("\n");
      const out = await askJSON(RerankSchema, {
        system: `You pick the 3 best people for a networking intro. Lens: ${LENS_BRIEF[lens]}. Write each "why" to the user, in second person, naming the shared problem concretely.`,
        user: `User goal: ${input.goal}\nUser: ${me ? `${me.role}, ${me.area}, ${me.city}` : "unknown"}\nGaps:\n${input.gaps
          .map((g) => `- [${g.type}] ${g.title}: ${g.why}`)
          .join("\n")}\n\nCandidates:\n${list}`,
      });
      const valid = new Set(candidates.map((c) => c.profile.id));
      picks = out.picks.filter((p) => valid.has(p.id)).slice(0, 3);
    } catch (err) {
      console.error("rerank failed, using heuristic order:", (err as Error).message);
    }
  }
  // Heuristic fill if Claude is unavailable or returned fewer than 3.
  for (const c of candidates) {
    if (picks.length >= 3) break;
    if (picks.some((p) => p.id === c.profile.id)) continue;
    picks.push({ id: c.profile.id, why: `${c.profile.summary} — ${c.reasons.join(", ")}.` });
  }

  const matches: Match[] = picks.map(({ id, why }) => {
    const p = getProfile(id)!;
    return {
      id,
      name: p.name,
      role: p.role,
      city: p.city,
      area: p.area,
      lens,
      why,
      warmPath: personaId ? warmPath(personaId, id) : null,
      source: "dataset",
    };
  });

  return {
    lens,
    me: { id: personaId ?? null, name: me?.name ?? "You" },
    contacts: personaId ? contactsOf(personaId) : [],
    matches,
    wildcard: await findWildcard({ goal: input.goal, gaps: input.gaps, personaId }),
    doors: personaId && me ? doorsToCompanies(personaId, me.target_companies.map((c) => c.id)).slice(0, 5) : [],
  };
}

// ---------- Intro ----------

const LANG: Record<string, string> = { es: "Spanish", ca: "Catalan", en: "English" };

export async function getIntro(input: {
  personaId?: string | null;
  matchId: string;
  via?: string | null;
  shorter?: boolean;
  previous?: string;
}): Promise<string> {
  const me = input.personaId ? getProfile(input.personaId) : undefined;
  const meRaw = input.personaId ? getPersona(input.personaId) : undefined;
  const target = getProfile(input.matchId);
  const via = input.via ? getProfile(input.via) : undefined;
  const targetTrigger = target?.reply_trigger || "";
  const viaTrigger = via?.reply_trigger || "";
  const lang = LANG[String(meRaw?.idioma_respuesta ?? "en")] ?? "English";
  const rel = input.personaId && input.via ? warmPath(input.personaId, input.via)?.hops[1] : undefined;

  const system = `You write short networking messages that sound like a real person typed them on their phone.
Rules: max 60 words. No greetings like "I hope this finds you well". No flattery, no buzzwords, no em dashes, no emojis.
One concrete reason, one clear ask, an easy way to say no. Write in ${lang}. Output only the message text.`;

  const who = target
    ? `${target.name}, ${target.role} in ${target.city}. ${target.summary}`
    : `${input.matchId} (external profile)`;
  const brief = via
    ? `Write a message from ${me?.name ?? "the user"} to their contact ${via.name} (${via.role}) asking for an intro to ${who}.
How they know ${via.name}: ${rel?.contexto ?? "unknown"} (closeness: ${rel?.cercania ?? "?"}).
What makes ${via.name} reply to messages: ${viaTrigger || "unknown"}`
    : `Write a direct first message from ${me?.name ?? "the user"} to ${who}. There is no mutual contact.`;

  const user = [
    brief,
    `What makes ${target?.name ?? "the target"} reply: ${targetTrigger || "unknown"} (mention what would make the intro worth their time).`,
    `Sender: ${me ? `${me.name}, ${me.role}, ${me.city}. ${me.summary}` : "unknown"}`,
    meRaw ? `Sender's goal (their words): ${meRaw.p11_conexiones_que_buscas ?? ""} ${meRaw.p09_reto_profesional ?? ""}` : "",
    input.shorter && input.previous ? `\nRewrite this previous draft to be about half as long, same tone:\n${input.previous}` : "",
  ].join("\n");

  return askText({ system, user, maxTokens: 2000 });
}
