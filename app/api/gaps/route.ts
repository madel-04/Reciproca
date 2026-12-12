import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { getGaps } from "@/lib/engine";
import { errorResponse, requireKey } from "../_util";

export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  try {
    const { goal, have, personaId } = await req.json();
    if (!goal || typeof goal !== "string") return NextResponse.json({ error: "goal is required" }, { status: 400 });
    const input = { goal, have: have ?? "", personaId: personaId ?? null };
    const { value, status } = await cached("gaps", input, () => getGaps(input), { fresh: wantsFresh(req) });
    return NextResponse.json(value, { headers: { "x-cache": status } });
  } catch (err) {
    return errorResponse(err);
  }
}
