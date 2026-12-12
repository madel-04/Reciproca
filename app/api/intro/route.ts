import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { getIntro } from "@/lib/engine";
import { isDormantContact } from "@/lib/graph";
import { isSiteLang } from "@/lib/site-language";
import { errorResponse, requireKey } from "../_util";

/** Plenty for a change in someone's own words, and stops a pasted document. */
const MAX_INSTRUCTION = 500;
/** What a rewrite is told to keep: earlier requests and the sentences typed by hand. */
const MAX_KEPT = 20;
const MAX_KEPT_TEXT = 2000;
/** A list of short texts, or undefined; anything else is an error. */
const textList = (v: unknown, max: number): string[] | undefined | null =>
  v == null ? undefined : Array.isArray(v) && v.length <= MAX_KEPT && v.every((x) => typeof x === "string" && x.length <= max) ? v : null;

export async function POST(req: Request) {
  try {
    const { personaId, matchId, via, shorter, instruction, previous, mode, afterReconnect, lang, asked, handWritten } = await req.json();
    const rewrite = !!shorter || instruction != null;
    const missing = requireKey(rewrite ? "Changing a draft needs Claude, and ANTHROPIC_API_KEY is not set. Add it to .env.local." : undefined);
    if (missing) return missing;
    if (!matchId) return NextResponse.json({ error: "matchId is required" }, { status: 400 });
    const reconnect = mode === "reconnect";
    if (reconnect && !(personaId && isDormantContact(personaId, matchId))) {
      return NextResponse.json({ error: "Reconnect messages are only for your own dormant contacts." }, { status: 400 });
    }
    if (lang != null && !isSiteLang(lang)) return NextResponse.json({ error: `Unknown language: ${String(lang)}` }, { status: 400 });
    const extra = {
      ...(reconnect ? { mode: "reconnect" as const } : {}),
      ...(afterReconnect ? { afterReconnect: true } : {}),
      ...(lang ? { lang } : {}),
    };
    if (instruction != null) {
      if (typeof instruction !== "string" || !instruction.trim() || instruction.length > MAX_INSTRUCTION)
        return NextResponse.json({ error: `instruction must be text, up to ${MAX_INSTRUCTION} characters` }, { status: 400 });
      if (typeof previous !== "string" || !previous.trim())
        return NextResponse.json({ error: "previous (the draft to change) is required with an instruction" }, { status: 400 });
    }
    const keep = { asked: textList(asked, MAX_INSTRUCTION), handWritten: textList(handWritten, MAX_KEPT_TEXT) };
    if (keep.asked === null || keep.handWritten === null)
      return NextResponse.json({ error: `asked and handWritten must be lists of up to ${MAX_KEPT} texts` }, { status: 400 });
    // A rewrite starts from whatever draft is on screen, so it is never cached.
    if (rewrite) {
      const message = await getIntro({
        personaId, matchId, via, shorter, instruction: instruction?.trim(), previous, ...extra,
        asked: keep.asked ?? undefined, handWritten: keep.handWritten ?? undefined,
      });
      return NextResponse.json({ message }, { headers: { "x-cache": "bypass" } });
    }
    // mode, afterReconnect and lang change the message, so they are part of the cache key (absent when default).
    const input = { personaId: personaId ?? null, matchId, via: reconnect ? null : (via ?? null), ...extra };
    // "intro-ask-first": drafts cached before the question came first (lib/engine.ts ASK_FIRST) are not reused.
    const { value: message, status } = await cached("intro-ask-first", input, () => getIntro(input), { fresh: wantsFresh(req) });
    return NextResponse.json({ message }, { headers: { "x-cache": status } });
  } catch (err) {
    return errorResponse(err);
  }
}
