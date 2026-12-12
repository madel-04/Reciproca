import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Claude, for the one-sentence reasons: off by default, so the reasons fall back to code.
const claude = vi.hoisted(() => ({ key: false, fail: false, prompts: [] as string[], whys: [] as { id: string; why: string }[] }));
vi.mock("@/lib/claude", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/claude")>()),
  hasApiKey: () => claude.key,
  askJSON: vi.fn(async (_schema: unknown, opts: { user: string }) => {
    claude.prompts.push(opts.user);
    if (claude.fail) throw new Error("rate limited");
    return { whys: claude.whys };
  }),
}));
import { clearMemoryCache } from "@/lib/cache";
import { findWildcards, getNovaProfile, normalizeCriteria, novaQuery, pickLive, shortName, type NovaResult } from "@/lib/nova";
import { parseRpcBody } from "@/lib/nova-mcp";
import type { Gap } from "@/lib/types";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nova-"));
const URL_ = "https://nova.test/recruiter/mcp";

const row = (id: string, match: number, extra: Partial<NovaResult> = {}): NovaResult => ({
  profileId: id,
  fullName: `Estela Zamora ${id}`,
  title: "Design Project Manager",
  location: "Málaga",
  matchPercentage: match,
  blacklist: null,
  latestExperience: { title: "Architect & Interior Design PM", company: "  Gil  Arquitectos ", isCurrent: true },
  ...extra,
});

/** A fake Nova MCP server: answers JSON-RPC over fetch and records the tool calls. */
function fakeNova(opts: { rows?: NovaResult[]; delayMs?: number; failTool?: string; expiredOnce?: boolean; openStream?: boolean } = {}) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const auth: string[] = [];
  let expired = !!opts.expiredOnce;
  const json = (body: unknown, status = 200) => {
    if (!opts.openStream || status !== 200) {
      return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "mcp-session-id": "s1" } });
    }
    // Like Nova: the reply comes as an event, in two chunks, and the stream stays open.
    const event = `event: message\ndata: ${JSON.stringify(body)}\n\n`;
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(event.slice(0, 20)));
        c.enqueue(new TextEncoder().encode(event.slice(20)));
      },
    });
    return new Response(stream, { status, headers: { "content-type": "text/event-stream", "mcp-session-id": "s1" } });
  };
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
    if (url.endsWith("/.well-known/oauth-authorization-server")) return json({ token_endpoint: "https://nova.test/oauth/token" });
    if (url === "https://nova.test/oauth/token") {
      expired = false;
      return json({ access_token: "fresh-token", refresh_token: "fresh-refresh", expires_in: 3600 });
    }
    auth.push(String((init?.headers as Record<string, string>)?.authorization ?? ""));
    if (expired) return json({ error: "unauthorized" }, 401);
    const msg = JSON.parse(String(init?.body));
    if (!("id" in msg)) return new Response(null, { status: 202 });
    if (msg.method === "initialize") return json({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: "2025-06-18" } });
    const { name, arguments: args } = msg.params;
    calls.push({ name, args });
    const reply = (data: unknown) =>
      json({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: JSON.stringify(data) }], isError: name === opts.failTool } });
    if (name === "agent_search_criteria")
      return reply({ searchId: 42, criteria: { general: { searchName: "x", locations: ["Spain"] }, roles: { roles: [] } } });
    if (name === "search_execute") return reply({ data: opts.rows ?? [] });
    return reply({ ok: true });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, auth };
}

const gaps = [{ title: "Sevilla architects in hotel projects" }] as Gap[];
let n = 0;
const goal = () => `Find hotel architects in Sevilla #${++n}`; // a new goal per test, so the cache never answers

beforeEach(() => {
  process.env.NOVA_MCP_URL = URL_;
  process.env.NOVA_MCP_TOKEN = "env-token";
  process.env.NOVA_MCP_REFRESH_TOKEN = "env-refresh";
  process.env.NOVA_MCP_CLIENT_ID = "client-1";
  process.env.NOVA_CACHE_DIR = path.join(tmp, "nova");
  process.env.API_CACHE_DIR = path.join(tmp, "api");
  process.env.NOVA_TIMEOUT_MS = "2000";
  clearMemoryCache();
  Object.assign(claude, { key: false, fail: false, prompts: [], whys: [] });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const k of ["NOVA_MCP_URL", "NOVA_MCP_TOKEN", "NOVA_MCP_REFRESH_TOKEN", "NOVA_MCP_CLIENT_ID", "NOVA_CACHE_DIR", "API_CACHE_DIR", "NOVA_TIMEOUT_MS"])
    delete process.env[k];
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("findWildcards with Nova configured", () => {
  it("returns live Nova people, best fits only, and cleans up the search", async () => {
    const nova = fakeNova({ rows: [row("a", 85), row("b", 40), row("c", 80, { blacklist: { reason: "x" } }), row("d", 70), row("e", 66), row("f", 90)] });
    const out = await findWildcards({ goal: goal(), gaps });

    expect(out.map((m) => m.id)).toEqual(["nova:a", "nova:d", "nova:e"]); // Nova's order, no weak fit, no blacklist, max 3
    expect(out[0]).toMatchObject({ name: "Estela Z.", lens: "wildcard", source: "nova", score: 0.85, giveBack: null, city: "Málaga" });
    expect(out[0].why).toBe("Architect & Interior Design PM at Gil Arquitectos in Málaga, outside your network."); // no key: plain line
    expect(nova.calls.map((c) => c.name)).toEqual(["agent_search_criteria", "search_update", "search_execute", "search_delete"]);
    expect(nova.calls[1].args.searchCriteria).toMatchObject({ general: { locations: [{ value: "Spain" }] } });
    expect(nova.auth[0]).toBe("Bearer env-token");
  });

  it("reads replies from an event stream that Nova keeps open", async () => {
    fakeNova({ rows: [row("a", 85)], openStream: true });
    expect((await findWildcards({ goal: goal(), gaps })).map((m) => m.id)).toEqual(["nova:a"]);
  });

  it("keeps live profiles for intros, also on disk", async () => {
    fakeNova({ rows: [row("keep", 88)] });
    await findWildcards({ goal: goal(), gaps });
    expect(getNovaProfile("nova:keep")).toMatchObject({ name: "Estela Z.", angle: "work as Architect & Interior Design PM at Gil Arquitectos" });
    expect(fs.existsSync(path.join(tmp, "nova", "profiles", "nova_keep.json"))).toBe(true);
  });

  it("runs one Nova search for the three lenses", async () => {
    const nova = fakeNova({ rows: [row("a", 85)] });
    const g = goal();
    await Promise.all([1, 2, 3].map(() => findWildcards({ goal: g, gaps })));
    expect(nova.calls.filter((c) => c.name === "search_execute")).toHaveLength(1);
  });

  it("renews an expired token and keeps the new one outside .env.local", async () => {
    const nova = fakeNova({ rows: [row("a", 85)], expiredOnce: true });
    expect((await findWildcards({ goal: goal(), gaps }))[0].id).toBe("nova:a");
    expect(nova.auth).toContain("Bearer fresh-token");
    expect(JSON.parse(fs.readFileSync(path.join(tmp, "nova", "token.json"), "utf8"))).toMatchObject({ access_token: "fresh-token" });
    fs.rmSync(path.join(tmp, "nova", "token.json"));
  });

  it("falls back to the mock profiles when Nova fails", async () => {
    fakeNova({ failTool: "search_execute" });
    expect((await findWildcards({ goal: goal(), gaps })).map((m) => m.id)).toEqual(["NOVA-001"]);
  });

  it("falls back to the mock profiles when Nova is too slow", async () => {
    process.env.NOVA_TIMEOUT_MS = "30";
    fakeNova({ rows: [row("a", 85)], delayMs: 50 });
    expect((await findWildcards({ goal: goal(), gaps })).map((m) => m.id)).toEqual(["NOVA-001"]);
  });

  it("falls back to the mock profiles when nobody is a good fit", async () => {
    fakeNova({ rows: [row("a", 20)] });
    expect((await findWildcards({ goal: goal(), gaps })).map((m) => m.id)).toEqual(["NOVA-001"]);
  });
});

describe("reasons for live wildcards", () => {
  it("asks Claude once, with Nova's facts only, and keeps Nova's order", async () => {
    claude.key = true;
    claude.whys = [
      { id: "nova:d", why: "Dana runs interior design projects, the hotel work you want to see from inside." },
      { id: "nova:a", why: "Estela leads design projects in Málaga, close to the hotel projects you named." },
      { id: "nova:zzz", why: "Not one of the picks." },
    ];
    fakeNova({ rows: [row("a", 85), row("d", 70, { latestEducation: { degree: "Architecture", school: "US" }, totalYearsOfExperience: 12 })] });
    const out = await findWildcards({ goal: goal(), gaps });

    expect(out.map((m) => m.id)).toEqual(["nova:a", "nova:d"]);
    expect(out[0].why).toBe("Estela leads design projects in Málaga, close to the hotel projects you named.");
    expect(out[1].why).toBe("Dana runs interior design projects, the hotel work you want to see from inside.");
    expect(claude.prompts).toHaveLength(1);
    expect(claude.prompts[0]).toContain("Gaps they named: Sevilla architects in hotel projects");
    expect(claude.prompts[0]).toContain(
      "nova:d | Estela Z. | Is Architect & Interior Design PM at Gil Arquitectos; based in Málaga; 12 years of experience; education: Architecture, US",
    );
    expect(claude.prompts[0]).not.toContain("70"); // never the fit %
  });

  it("falls back to the plain line when Claude fails", async () => {
    claude.key = true;
    claude.fail = true;
    fakeNova({ rows: [row("a", 85)] });
    expect((await findWildcards({ goal: goal(), gaps }))[0].why).toBe("Architect & Interior Design PM at Gil Arquitectos in Málaga, outside your network.");
  });
});

describe("mapping helpers", () => {
  it("shortens names like the dataset", () => {
    expect(shortName("Estela Zamora Ruiz")).toBe("Estela Z.");
    expect(shortName("Estela Z.")).toBe("Estela Z.");
    expect(shortName("Cher")).toBe("Cher");
    expect(shortName(undefined)).toBe("Nova profile");
  });

  it("normalizes the agent's criteria for search_update", () => {
    expect(normalizeCriteria({ general: { searchName: "x", locations: ["Spain", { value: "Lisbon" }] } })).toEqual({
      general: { locations: [{ value: "Spain" }, { value: "Lisbon" }] },
      roles: {},
      companies: {},
      languages: {},
      educations: {},
    });
  });

  it("asks Nova with the goal and the picked gaps", () => {
    expect(novaQuery(" Meet hotel architects ", gaps)).toBe("Meet hotel architects\nThey could help with: Sevilla architects in hotel projects.");
  });

  it("keeps rows without a match percentage out", () => {
    expect(pickLive([row("x", 0, { matchPercentage: null })])).toEqual([]);
  });

  it("reads JSON-RPC replies sent as an event stream", () => {
    expect(parseRpcBody("text/event-stream", 'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"ok":1}}\n\n')).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { ok: 1 },
    });
  });
});
