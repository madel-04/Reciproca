import { NextResponse } from "next/server";
import { getMatches } from "@/lib/engine";
import type { Lens } from "@/lib/types";
import { errorResponse } from "../_util";

const LENSES: Lens[] = ["other", "been", "unusual"];

// Works without an API key too: falls back to the heuristic shortlist order.
export async function POST(req: Request) {
  try {
    const { goal, gaps, lens, personaId } = await req.json();
    if (!LENSES.includes(lens)) return NextResponse.json({ error: "lens must be other|been|unusual" }, { status: 400 });
    return NextResponse.json(await getMatches({ goal: goal ?? "", gaps: gaps ?? [], lens, personaId }));
  } catch (err) {
    return errorResponse(err);
  }
}
