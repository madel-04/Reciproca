import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { hasApiKey } from "@/lib/claude";
import { getMatches } from "@/lib/engine";
import type { Lens } from "@/lib/types";
import { errorResponse } from "../_util";

const LENSES: Lens[] = ["other", "been", "unusual"];

// Works without an API key too: falls back to the heuristic shortlist order.
export async function POST(req: Request) {
  try {
    const { goal, gaps, lens, personaId } = await req.json();
    if (!LENSES.includes(lens)) return NextResponse.json({ error: "lens must be other|been|unusual" }, { status: 400 });
    const input = { goal: goal ?? "", gaps: gaps ?? [], lens, personaId: personaId ?? null };
    // Without a key the order is the heuristic one; keep it apart from Claude-ranked results.
    const { value, status } = await cached("matches", { ...input, ranked: hasApiKey() }, () => getMatches(input), {
      fresh: wantsFresh(req),
    });
    return NextResponse.json(value, { headers: { "x-cache": status } });
  } catch (err) {
    return errorResponse(err);
  }
}
