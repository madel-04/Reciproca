import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Claude is replaced by a fake that "writes" a fixed answer in small chunks. It can pause
// after a given chunk, so tests can see what reached the client before Claude finished.
const fake = vi.hoisted(() => ({
  chunks: [] as string[],
  pauseAfter: -1,
  release: () => {},
  failWith: null as Error | null,
  calls: 0,
}));

vi.mock("@/lib/claude", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/claude")>();
  return {
    ...real,
    hasApiKey: () => true,
    streamJSON: vi.fn(async (_schema: unknown, opts: { onText: (snapshot: string) => void }) => {
      fake.calls++;
      let text = "";
      for (let i = 0; i < fake.chunks.length; i++) {
        text += fake.chunks[i];
        opts.onText(text);
        if (i === fake.pauseAfter) await new Promise<void>((resolve) => (fake.release = resolve));
        else await Promise.resolve();
      }
      if (fake.failWith) throw fake.failWith;
      return JSON.parse(text);
    }),
  };
});

const { ClaudeRefusal } = await import("@/lib/claude");
const { clearMemoryCache } = await import("@/lib/cache");
const { completedGaps } = await import("@/lib/gap-stream");
const { streamGaps, MAX_GAPS } = await import("@/lib/engine");
const { POST } = await import("@/app/api/gaps/route");
const { readGapsStream } = await import("@/lib/api-client");

const gap = (n: number, extra = "") => ({ type: "people", title: `Gap ${n}${extra}`, why: `Because ${n}.` });
const ANSWER = { gaps: [1, 2, 3, 4, 5].map((n) => gap(n)), overlooked: "You might be overlooking your old boss." };
const TEXT = JSON.stringify(ANSWER);
/** The answer cut into 9-character chunks, like a stream. */
const chunked = (text = TEXT) => text.match(/[\s\S]{1,9}/g) ?? [];
/** Index of the chunk that completes the first gap. */
const firstGapChunk = () => chunked().findIndex((_, i) => completedGaps(chunked().slice(0, i + 1).join("")).length > 0);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gaps-"));
let n = 0;
const post = (body: object) =>
  POST(new Request("http://localhost/api/gaps", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
const goal = () => `Teach vocational health courses #${++n}`;

/** Read NDJSON lines from a response as they arrive. */
function lineReader(res: Response) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  return async function next(): Promise<Record<string, unknown> | null> {
    for (;;) {
      const nl = buffer.indexOf("\n");
      if (nl >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        return JSON.parse(line);
      }
      const { value, done } = await reader.read();
      if (done) return null;
      buffer += decoder.decode(value, { stream: true });
    }
  };
}

async function allLines(res: Response) {
  const next = lineReader(res);
  const lines: Record<string, unknown>[] = [];
  for (let line = await next(); line; line = await next()) lines.push(line);
  return lines;
}

beforeEach(() => {
  process.env.API_CACHE_DIR = tmp;
  clearMemoryCache();
  Object.assign(fake, { chunks: chunked(), pauseAfter: -1, failWith: null, calls: 0 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterAll(() => {
  delete process.env.API_CACHE_DIR;
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("completedGaps", () => {
  it("returns only the gap objects that are finished", () => {
    const cut = TEXT.indexOf("Gap 3");
    expect(completedGaps(TEXT.slice(0, cut))).toEqual([gap(1), gap(2)]);
    expect(completedGaps(TEXT)).toEqual(ANSWER.gaps);
  });

  it("ignores braces, brackets and quotes inside strings", () => {
    const tricky = { gaps: [gap(1, ' "quoted" {curly} [square] \\ end')], overlooked: "x" };
    const text = JSON.stringify(tricky);
    expect(completedGaps(text)).toEqual(tricky.gaps);
    expect(completedGaps(text.slice(0, text.indexOf("{curly}") + 3))).toEqual([]);
  });

  it("only reads the gaps array, wherever it is", () => {
    expect(completedGaps(JSON.stringify({ overlooked: "{a}", gaps: [gap(1)] }))).toEqual([gap(1)]);
    expect(completedGaps(JSON.stringify({ other: [{ a: 1 }] }))).toEqual([]);
    expect(completedGaps("")).toEqual([]);
  });
});

describe("streamGaps", () => {
  it("sends each gap once, in order, at most MAX_GAPS, and resolves with the full answer", async () => {
    const seen: string[] = [];
    const out = await streamGaps({ goal: goal(), have: "" }, (g) => seen.push(`${g.id}:${g.title}`));
    expect(seen).toEqual(["g1:Gap 1", "g2:Gap 2", "g3:Gap 3", "g4:Gap 4"]);
    expect(out.gaps.map((g) => g.id)).toEqual(["g1", "g2", "g3", "g4"]);
    expect(out.gaps).toHaveLength(MAX_GAPS);
    expect(out.overlooked).toBe(ANSWER.overlooked);
  });
});

describe("POST /api/gaps", () => {
  it("sends the first gap before Claude has finished", async () => {
    fake.pauseAfter = firstGapChunk();
    const res = await post({ goal: goal(), have: "" });
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    const next = lineReader(res);
    expect(await next()).toEqual({ type: "gap", gap: { ...gap(1), id: "g1" } }); // Claude is still paused here
    fake.release();
    const rest: Record<string, unknown>[] = [];
    for (let line = await next(); line; line = await next()) rest.push(line);
    expect(rest.filter((l) => l.type === "gap")).toHaveLength(3);
    expect(rest.at(-1)).toMatchObject({ type: "done", cache: "miss", value: { overlooked: ANSWER.overlooked } });
  });

  it("streams a cached answer at once, without calling Claude again", async () => {
    const body = { goal: goal(), have: "" };
    await allLines(await post(body));
    const lines = await allLines(await post(body));
    expect(fake.calls).toBe(1);
    expect(lines.map((l) => l.type)).toEqual(["gap", "gap", "gap", "gap", "done"]);
    expect(lines.at(-1)).toMatchObject({ cache: "hit-memory" });
  });

  it("ends with an error line when Claude fails", async () => {
    fake.failWith = new ClaudeRefusal("Claude declined this request");
    const lines = await allLines(await post({ goal: goal(), have: "" }));
    expect(lines.at(-1)).toEqual({ type: "error", error: "Claude declined this request", status: 422 });
  });

  it("still answers bad input with a plain JSON 400", async () => {
    const res = await post({ have: "" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "goal is required" });
  });
});

describe("readGapsStream", () => {
  const streamOf = (text: string) => {
    const chunks = text.match(/[\s\S]{1,7}/g) ?? [];
    return new Response(
      new ReadableStream({
        start(c) {
          for (const chunk of chunks) c.enqueue(new TextEncoder().encode(chunk));
          c.close();
        },
      }),
    );
  };
  const done = { gaps: [{ ...gap(1), id: "g1" }], overlooked: "x" };

  it("calls onGap per gap and resolves with the done answer, also when lines are split across chunks", async () => {
    const seen: string[] = [];
    const text = `${JSON.stringify({ type: "gap", gap: done.gaps[0] })}\n${JSON.stringify({ type: "done", value: done })}\n`;
    expect(await readGapsStream(streamOf(text), (g) => seen.push(g.id))).toEqual(done);
    expect(seen).toEqual(["g1"]);
  });

  it("throws the server's error", async () => {
    await expect(readGapsStream(streamOf(`${JSON.stringify({ type: "error", error: "Invalid ANTHROPIC_API_KEY." })}\n`))).rejects.toThrow(
      "Invalid ANTHROPIC_API_KEY.",
    );
  });

  it("throws when the stream ends without an answer", async () => {
    await expect(readGapsStream(streamOf(`${JSON.stringify({ type: "gap", gap: done.gaps[0] })}\n`))).rejects.toThrow("ended before");
  });
});
