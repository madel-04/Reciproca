import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { getIntro } from "@/lib/engine";
import { errorResponse, requireKey } from "../_util";

export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  try {
    const { personaId, matchId, via, shorter, previous } = await req.json();
    if (!matchId) return NextResponse.json({ error: "matchId is required" }, { status: 400 });
    // "Make it shorter" rewrites whatever draft is on screen, so it is never cached.
    if (shorter) {
      const message = await getIntro({ personaId, matchId, via, shorter, previous });
      return NextResponse.json({ message }, { headers: { "x-cache": "bypass" } });
    }
    const input = { personaId: personaId ?? null, matchId, via: via ?? null };
    const { value: message, status } = await cached("intro", input, () => getIntro(input), { fresh: wantsFresh(req) });
    return NextResponse.json({ message }, { headers: { "x-cache": status } });
  } catch (err) {
    return errorResponse(err);
  }
}
