import { NextResponse } from "next/server";
import { cached, wantsFresh } from "@/lib/cache";
import { streamGaps } from "@/lib/engine";
import type { Gap } from "@/lib/types";
import { errorInfo, requireKey } from "../_util";

/**
 * Streams the gaps as newline-delimited JSON, one line per event:
 *   {"type":"gap","gap":{...}}                       as soon as each gap is written (g1…g4)
 *   {"type":"done","value":{gaps,overlooked},"cache":"miss"}   the full answer; keep this one
 *   {"type":"error","error":"...","status":422}      instead of "done" when it fails
 * A cached answer streams its gaps at once. Bad input and a missing key still get a plain
 * JSON error with an HTTP status, before any streaming starts.
 */
export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  let input: { goal: string; have: string; personaId: string | null };
  try {
    const { goal, have, personaId } = await req.json();
    if (!goal || typeof goal !== "string") return NextResponse.json({ error: "goal is required" }, { status: 400 });
    input = { goal, have: have ?? "", personaId: personaId ?? null };
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const fresh = wantsFresh(req);
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      const sent = new Set<string>();
      const sendGap = (gap: Gap) => {
        if (sent.has(gap.id)) return;
        sent.add(gap.id);
        send({ type: "gap", gap });
      };
      try {
        const { value, status } = await cached("gaps", input, () => streamGaps(input, sendGap), { fresh });
        value.gaps.forEach(sendGap); // a cached answer, or one shared with an identical request
        send({ type: "done", value, cache: status });
      } catch (err) {
        console.error(err);
        send({ type: "error", ...errorInfo(err) });
      }
      controller.close();
    },
  });

  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
