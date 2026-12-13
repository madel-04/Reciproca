// Response cache for the API routes, keyed by the request input.
//
// A repeated live run (rehearsals, the second time on stage) is answered from memory,
// or from data/cache/api/<hash>.json after a server restart, with no Claude call.
// data/cache/ is gitignored, so cached answers never reach the repo.
//
// Stale answers: bump CACHE_VERSION when a prompt or model changes, delete
// data/cache/api/, or send ?fresh=1 to recompute (and overwrite) one entry.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** Bump when prompts, models or response shapes change, so old answers stop matching. */
export const CACHE_VERSION = "3";

/** data/cache/api, or API_CACHE_DIR when set (tests). */
export const cacheDir = () => process.env.API_CACHE_DIR ?? path.join(process.cwd(), "data", "cache", "api");

export type CacheStatus = "hit-memory" | "hit-disk" | "miss" | "bypass";

// Kept on globalThis so Next's dev reloads don't empty it.
const g = globalThis as typeof globalThis & {
  __apiCache?: Map<string, unknown>;
  __apiInflight?: Map<string, Promise<unknown>>;
  __apiPrivate?: Set<string>;
};
const memory = (g.__apiCache ??= new Map());
const inflight = (g.__apiInflight ??= new Map());
const privateTexts = (g.__apiPrivate ??= new Set());

/** Text drawn from someone's own files: what is made from it later (its translation) stays off the disk too. */
export function markPrivate(texts: string[]) {
  texts.filter((t) => t.trim()).forEach((t) => privateTexts.add(t));
}
/** Also true for a piece of a private text: the page splits the "overlooked" line. */
export const isPrivate = (text: string) => [...privateTexts].some((p) => p.includes(text));

/** JSON with object keys sorted, so {a,b} and {b,a} hash the same. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export function cacheKey(route: string, input: unknown): string {
  return crypto.createHash("sha256").update(`${CACHE_VERSION}\n${route}\n${stable(input)}`).digest("hex").slice(0, 32);
}

function readDisk<T>(key: string): T | undefined {
  try {
    return JSON.parse(fs.readFileSync(path.join(cacheDir(), `${key}.json`), "utf8")).value as T;
  } catch {
    return undefined; // missing or unreadable: treat as a miss
  }
}

function writeDisk(key: string, route: string, value: unknown) {
  try {
    fs.mkdirSync(cacheDir(), { recursive: true });
    const file = path.join(cacheDir(), `${key}.json`);
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ route, version: CACHE_VERSION, savedAt: new Date().toISOString(), value }));
    fs.renameSync(tmp, file);
  } catch (err) {
    console.warn(`[cache] could not write ${key}:`, (err as Error).message); // the answer still goes out
  }
}

/**
 * Return the cached answer for (route, input), or compute, store and return it.
 * Only successful results are stored. Identical requests that arrive while the first
 * is still running share its result instead of calling Claude twice.
 * `fresh` skips the lookup but still stores the new answer.
 * `memoryOnly` keeps the answer off the disk, for answers drawn from someone's own files.
 */
export async function cached<T>(
  route: string,
  input: unknown,
  compute: () => Promise<T>,
  opts: { fresh?: boolean; memoryOnly?: boolean } = {},
): Promise<{ value: T; status: CacheStatus }> {
  const key = cacheKey(route, input);

  if (!opts.fresh) {
    if (memory.has(key)) return { value: memory.get(key) as T, status: "hit-memory" };
    const disk = opts.memoryOnly ? undefined : readDisk<T>(key);
    if (disk !== undefined) {
      memory.set(key, disk);
      return { value: disk, status: "hit-disk" };
    }
    const running = inflight.get(key);
    if (running) return { value: (await running) as T, status: "hit-memory" };
  }

  const job = compute().then((value) => {
    memory.set(key, value);
    if (!opts.memoryOnly) writeDisk(key, route, value);
    return value;
  });
  inflight.set(key, job);
  try {
    return { value: await job, status: opts.fresh ? "bypass" : "miss" };
  } finally {
    if (inflight.get(key) === job) inflight.delete(key);
  }
}

/** True when the request asks to skip the cache (?fresh=1). */
export function wantsFresh(req: Request): boolean {
  const v = new URL(req.url).searchParams.get("fresh");
  return v !== null && v !== "0" && v !== "false";
}

/** Empty the in-memory cache (tests). The files on disk are left alone. */
export function clearMemoryCache() {
  memory.clear();
  privateTexts.clear();
  inflight.clear();
}
