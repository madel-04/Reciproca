import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { hasApiKey } from "@/lib/claude";
import { getMatches } from "@/lib/engine";
import { findWildcards } from "@/lib/nova";
import type { Lens } from "@/lib/types";
import { errorResponse } from "../_util";

const LENSES: Lens[] = ["other", "been", "unusual", "comp"];

// Works without an API key too: falls back to the heuristic shortlist order.
export async function POST(req: Request) {
  try {
    const { goal, gaps, lens, personaId } = await req.json();
    if (!LENSES.includes(lens)) return NextResponse.json({ error: "lens must be other|been|unusual|comp" }, { status: 400 });
    const input = { goal: goal ?? "", gaps: gaps ?? [], lens, personaId: personaId ?? null };
    // Without a key the order is the heuristic one; keep it apart from Claude-ranked results.
    const { value, status } = await cached("matches", { ...input, ranked: hasApiKey() }, () => getMatches(input), {
      fresh: wantsFresh(req),
    });
    // Wildcards are looked up on every request (the Nova search has its own cache), so a
    // one-off fallback to the mock profiles, when Nova was slow, does not stick here.
    const wildcards = await findWildcards(input);
    return NextResponse.json({ ...value, wildcard: wildcards[0] ?? null, wildcards }, { headers: { "x-cache": status } });
  } catch (err) {
    return errorResponse(err);
  }
}
