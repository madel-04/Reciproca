import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cached, cacheKey, clearMemoryCache, wantsFresh } from "@/lib/cache";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "api-cache-"));
process.env.API_CACHE_DIR = dir;
afterAll(() => {
  delete process.env.API_CACHE_DIR;
  fs.rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  clearMemoryCache();
  for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f));
});

describe("cached", () => {
  it("computes once, then answers from memory", async () => {
    const compute = vi.fn(async () => ({ gaps: ["a"] }));
    expect(await cached("gaps", { goal: "g" }, compute)).toEqual({ value: { gaps: ["a"] }, status: "miss" });
    expect(await cached("gaps", { goal: "g" }, compute)).toEqual({ value: { gaps: ["a"] }, status: "hit-memory" });
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it("answers from disk after a restart (memory emptied)", async () => {
    await cached("intro", { matchId: "R048" }, async () => "Hola Sara");
    expect(fs.readdirSync(dir).filter((f) => f.endsWith(".json"))).toHaveLength(1);
    clearMemoryCache();
    const compute = vi.fn(async () => "something else");
    expect(await cached("intro", { matchId: "R048" }, compute)).toEqual({ value: "Hola Sara", status: "hit-disk" });
    expect(compute).not.toHaveBeenCalled();
  });

  it("recomputes and overwrites when fresh is asked for", async () => {
    await cached("intro", { matchId: "R048" }, async () => "old");
    expect(await cached("intro", { matchId: "R048" }, async () => "new", { fresh: true })).toEqual({ value: "new", status: "bypass" });
    expect((await cached("intro", { matchId: "R048" }, async () => "unused")).value).toBe("new");
  });

  it("does not store failures", async () => {
    await expect(cached("gaps", { goal: "x" }, async () => Promise.reject(new Error("rate limited")))).rejects.toThrow("rate limited");
    expect(fs.readdirSync(dir)).toHaveLength(0);
    expect((await cached("gaps", { goal: "x" }, async () => "ok")).status).toBe("miss");
  });

  it("shares one call between identical requests that arrive together", async () => {
    let release!: () => void;
    const compute = vi.fn(() => new Promise<string>((r) => (release = () => r("done"))));
    const a = cached("matches", { lens: "other" }, compute);
    const b = cached("matches", { lens: "other" }, compute);
    release();
    expect((await a).value).toBe("done");
    expect((await b).value).toBe("done");
    expect(compute).toHaveBeenCalledTimes(1);
  });
});

describe("cacheKey", () => {
  it("ignores key order and undefined fields", () => {
    expect(cacheKey("gaps", { goal: "g", have: "h" })).toBe(cacheKey("gaps", { have: "h", goal: "g", personaId: undefined }));
  });

  it("separates routes and inputs", () => {
    expect(cacheKey("gaps", { goal: "g" })).not.toBe(cacheKey("intro", { goal: "g" }));
    expect(cacheKey("matches", { lens: "other" })).not.toBe(cacheKey("matches", { lens: "been" }));
    expect(cacheKey("matches", { gaps: [{ id: 1 }, { id: 2 }] })).not.toBe(cacheKey("matches", { gaps: [{ id: 2 }, { id: 1 }] }));
  });
});

describe("wantsFresh", () => {
  it("reads ?fresh", () => {
    expect(wantsFresh(new Request("http://x/api/gaps?fresh=1"))).toBe(true);
    expect(wantsFresh(new Request("http://x/api/gaps?fresh"))).toBe(true);
    expect(wantsFresh(new Request("http://x/api/gaps?fresh=0"))).toBe(false);
    expect(wantsFresh(new Request("http://x/api/gaps"))).toBe(false);
  });
});
