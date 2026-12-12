import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { getIntro } from "@/lib/engine";
import { isDormantContact } from "@/lib/graph";
import { errorResponse, requireKey } from "../_util";

export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  try {
    const { personaId, matchId, via, shorter, previous, mode, afterReconnect } = await req.json();
    if (!matchId) return NextResponse.json({ error: "matchId is required" }, { status: 400 });
    const reconnect = mode === "reconnect";
    if (reconnect && !(personaId && isDormantContact(personaId, matchId))) {
      return NextResponse.json({ error: "Reconnect messages are only for your own dormant contacts." }, { status: 400 });
    }
    const extra = { ...(reconnect ? { mode: "reconnect" as const } : {}), ...(afterReconnect ? { afterReconnect: true } : {}) };
    // "Make it shorter" rewrites whatever draft is on screen, so it is never cached.
    if (shorter) {
      const message = await getIntro({ personaId, matchId, via, shorter, previous, ...extra });
      return NextResponse.json({ message }, { headers: { "x-cache": "bypass" } });
    }
    // mode and afterReconnect change the message, so they are part of the cache key (absent when default).
    const input = { personaId: personaId ?? null, matchId, via: reconnect ? null : (via ?? null), ...extra };
    const { value: message, status } = await cached("intro", input, () => getIntro(input), { fresh: wantsFresh(req) });
    return NextResponse.json({ message }, { headers: { "x-cache": status } });
  } catch (err) {
    return errorResponse(err);
  }
}
