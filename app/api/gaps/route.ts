import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { filesError, MAX_TOTAL_BYTES } from "@/lib/attachments";
import { cached, markPrivate, wantsFresh } from "@/lib/cache";
import { streamGaps } from "@/lib/engine";
import type { Gap } from "@/lib/types";
import { errorInfo, requireKey } from "../_util";

/**
 * Streams the gaps as newline-delimited JSON, one line per event:
 *   {"type":"gap","gap":{...}}                       as soon as each gap is written (g1…g4)
 *   {"type":"done","value":{gaps,overlooked},"cache":"miss"}   the full answer; keep this one
 *   {"type":"error","error":"...","status":422}      instead of "done" when it fails
 * The body is JSON, or a form with the same fields plus `files` when PDFs are attached. The files
 * are never written anywhere: only their hashes go in the cache key, and the answer, which can
 * quote a CV, is cached in memory only.
 * A cached answer streams its gaps at once. Bad input and a missing key still get a plain
 * JSON error with an HTTP status, before any streaming starts.
 */
export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  let input: { goal: string; have: string; personaId: string | null };
  let files: Uint8Array[] = [];
  const isForm = (req.headers.get("content-type") ?? "").startsWith("multipart/form-data");
  try {
    // Far over the limit: don't even read it (the spare megabyte is for the text and the form itself).
    if (isForm && Number(req.headers.get("content-length")) > MAX_TOTAL_BYTES + 1024 * 1024) {
      const { status, ...body } = filesError([new Uint8Array(MAX_TOTAL_BYTES + 1)])!;
      return NextResponse.json(body, { status });
    }
    const { goal, have, personaId, attached } = isForm ? readForm(await req.formData()) : { ...(await req.json()), attached: [] };
    if (!goal || typeof goal !== "string") return NextResponse.json({ error: "goal is required" }, { status: 400 });
    input = { goal, have: have ?? "", personaId: personaId ?? null };
    files = await Promise.all((attached as File[]).map(async (f) => new Uint8Array(await f.arrayBuffer())));
    const wrong = filesError(files);
    if (wrong) return NextResponse.json({ error: wrong.error, code: wrong.code }, { status: wrong.status });
  } catch {
    return NextResponse.json({ error: "Body must be JSON or a form" }, { status: 400 });
  }
  const fresh = wantsFresh(req);
  const withFiles = files.length > 0;
  // A new CV is a new question; the same files in another order are not. Without files the key is as before.
  const key = withFiles ? { ...input, files: files.map((f) => crypto.createHash("sha256").update(f).digest("hex")).sort() } : input;
  const compute = async (onGap: (gap: Gap) => void) => {
    const value = await streamGaps({ ...input, documents: files.map((f) => Buffer.from(f).toString("base64")) }, onGap);
    if (withFiles) markPrivate([...value.gaps.flatMap((g) => [g.title, g.why]), value.overlooked]);
    return value;
  };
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
        const { value, status } = await cached("gaps", key, () => compute(sendGap), { fresh, memoryOnly: withFiles });
        value.gaps.forEach(sendGap); // a cached answer, or one shared with an identical request
        send({ type: "done", value, cache: status });
      } catch (err) {
        console.error(err);
        send({ type: "error", ...errorInfo(err, { withFiles }) });
      }
      controller.close();
    },
  });

  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}

function readForm(form: FormData) {
  return {
    goal: form.get("goal"),
    have: form.get("have"),
    personaId: form.get("personaId"),
    attached: form.getAll("files").filter((f) => typeof f !== "string"),
  };
}
