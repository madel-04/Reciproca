// Minimal client for the Nova Recruiter MCP server (Streamable HTTP, JSON-RPC).
//
// Auth: the server takes OAuth bearer tokens from its own sign-in flow. Run
// `npm run nova:login` once; it writes NOVA_MCP_TOKEN, NOVA_MCP_REFRESH_TOKEN and
// NOVA_MCP_CLIENT_ID to .env.local. When the access token expires, this client
// refreshes it and keeps the new pair in data/cache/nova/token.json (gitignored).
// Tokens are never logged.
import fs from "node:fs";
import path from "node:path";

export class NovaUnavailable extends Error {}

type Tokens = { access_token: string; refresh_token?: string; expires_at?: number };

/** data/cache/nova/token.json, or under NOVA_CACHE_DIR when set (tests). */
const TOKEN_FILE = () =>
  path.join(process.env.NOVA_CACHE_DIR ?? path.join(process.cwd(), "data", "cache", "nova"), "token.json");

export function novaConfigured(): boolean {
  return Boolean(process.env.NOVA_MCP_URL && (process.env.NOVA_MCP_TOKEN || fs.existsSync(TOKEN_FILE())));
}

function loadTokens(): Tokens | null {
  try {
    const saved = JSON.parse(fs.readFileSync(TOKEN_FILE(), "utf8")) as Tokens;
    if (saved.access_token) return saved;
  } catch {
    /* no refreshed tokens yet */
  }
  const access = process.env.NOVA_MCP_TOKEN?.trim();
  return access ? { access_token: access, refresh_token: process.env.NOVA_MCP_REFRESH_TOKEN?.trim() } : null;
}

function saveTokens(t: Tokens) {
  fs.mkdirSync(path.dirname(TOKEN_FILE()), { recursive: true });
  fs.writeFileSync(TOKEN_FILE(), JSON.stringify(t), { mode: 0o600 });
}

/** OAuth token endpoint of the server that issued our tokens (from its public metadata). */
export async function tokenEndpoint(mcpUrl: string): Promise<string> {
  const origin = new URL(mcpUrl).origin;
  try {
    const res = await fetch(`${origin}/.well-known/oauth-authorization-server`);
    const meta = (await res.json()) as { token_endpoint?: string };
    if (meta.token_endpoint) return meta.token_endpoint;
  } catch {
    /* fall through to the conventional path */
  }
  return `${origin}/oauth/token`;
}

async function refresh(mcpUrl: string, current: Tokens): Promise<Tokens | null> {
  const clientId = process.env.NOVA_MCP_CLIENT_ID?.trim();
  if (!current.refresh_token || !clientId) return null;
  const res = await fetch(await tokenEndpoint(mcpUrl), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: current.refresh_token, client_id: clientId }),
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!j.access_token) return null;
  const next: Tokens = {
    access_token: j.access_token,
    refresh_token: j.refresh_token ?? current.refresh_token,
    expires_at: j.expires_in ? Date.now() + j.expires_in * 1000 : undefined,
  };
  saveTokens(next);
  return next;
}

/** Parse a JSON-RPC reply sent as plain JSON or as a server-sent event stream. */
export function parseRpcBody(contentType: string, text: string): { result?: unknown; error?: { message?: string } } {
  if (contentType.includes("text/event-stream")) {
    const data = text
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean)
      .pop();
    if (!data) throw new NovaUnavailable("empty event stream");
    return JSON.parse(data);
  }
  return JSON.parse(text);
}

export class NovaMcp {
  private session: string | null = null;
  private nextId = 0;
  private tokens: Tokens | null;

  constructor(
    private url = process.env.NOVA_MCP_URL ?? "",
    private signal?: AbortSignal,
  ) {
    this.tokens = loadTokens();
  }

  private async post(body: object, retried = false): Promise<Response> {
    if (!this.url || !this.tokens) throw new NovaUnavailable("Nova MCP is not configured");
    const headers: Record<string, string> = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${this.tokens.access_token}`,
    };
    if (this.session) headers["mcp-session-id"] = this.session;
    const res = await fetch(this.url, { method: "POST", headers, body: JSON.stringify(body), signal: this.signal });
    if (res.status === 401 && !retried) {
      const next = await refresh(this.url, this.tokens);
      if (!next) throw new NovaUnavailable("Nova token is invalid or expired (run `npm run nova:login`)");
      this.tokens = next;
      return this.post(body, true);
    }
    if (res.status === 401) throw new NovaUnavailable("Nova token is invalid or expired (run `npm run nova:login`)");
    if (!res.ok && res.status !== 202) throw new NovaUnavailable(`Nova MCP returned ${res.status}`);
    this.session = res.headers.get("mcp-session-id") ?? this.session;
    return res;
  }

  private async request(method: string, params?: unknown): Promise<unknown> {
    const res = await this.post({ jsonrpc: "2.0", id: ++this.nextId, method, params });
    const reply = parseRpcBody(res.headers.get("content-type") ?? "", await res.text());
    if (reply.error) throw new NovaUnavailable(`Nova ${method}: ${reply.error.message ?? "error"}`);
    return reply.result;
  }

  async connect() {
    await this.request("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "talent-universe", version: "0.1.0" },
    });
    await this.post({ jsonrpc: "2.0", method: "notifications/initialized" });
  }

  /** Call a tool and return its JSON result. */
  async call<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const result = (await this.request("tools/call", { name, arguments: args })) as {
      content?: { type: string; text?: string }[];
      isError?: boolean;
    };
    const text = result.content?.find((c) => c.type === "text")?.text ?? "";
    if (result.isError) throw new NovaUnavailable(`Nova ${name}: ${text.slice(0, 200)}`);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new NovaUnavailable(`Nova ${name}: reply is not JSON`);
    }
  }
}
