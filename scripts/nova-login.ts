/**
 * Sign in to the Nova Recruiter MCP server once and save a token that renews itself.
 *   npm run nova:login
 * Needs NOVA_MCP_URL in .env.local. Opens Nova's sign-in page in your browser (OAuth
 * with PKCE); after you approve, writes NOVA_MCP_TOKEN, NOVA_MCP_REFRESH_TOKEN,
 * NOVA_MCP_CLIENT_ID and NOVA_MCP_CLIENT_SECRET to .env.local. Tokens are never printed.
 */
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ENV_FILE = path.join(process.cwd(), ".env.local");
const PORT = Number(process.env.NOVA_LOGIN_PORT) || 8976;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;

type AuthServer = { authorization_endpoint: string; token_endpoint: string; registration_endpoint?: string };

const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${url} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

/** Set (or add) KEY=value lines in .env.local, leaving every other line as it is. */
function writeEnv(values: Record<string, string>) {
  const lines = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/) : [];
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  for (const [key, value] of Object.entries(values)) {
    const i = lines.findIndex((l) => l.startsWith(`${key}=`));
    if (i >= 0) lines[i] = `${key}=${value}`;
    else lines.push(`${key}=${value}`);
  }
  fs.writeFileSync(ENV_FILE, `${lines.join("\n")}\n`);
}

function openBrowser(url: string) {
  const [cmd, args]: [string, string[]] =
    process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] :
    process.platform === "darwin" ? ["open", [url]] :
    ["xdg-open", [url]];
  execFile(cmd, args, () => {}); // if it fails, the URL is printed anyway
}

async function main() {
  const mcpUrl = process.env.NOVA_MCP_URL;
  if (!mcpUrl) throw new Error("Set NOVA_MCP_URL in .env.local first.");
  const origin = new URL(mcpUrl).origin;

  // 1. Where to sign in (the MCP server's public OAuth metadata).
  const resource = await getJson<{ authorization_servers?: string[] }>(`${origin}/.well-known/oauth-protected-resource`).catch(
    () => ({ authorization_servers: [origin] }),
  );
  const issuer = (resource.authorization_servers?.[0] ?? origin).replace(/\/$/, "");
  const as = await getJson<AuthServer>(`${issuer}/.well-known/oauth-authorization-server`);

  // 2. Register this app as a client (dynamic client registration), unless one is set.
  //    Nova gives every client a secret and asks for it at the token endpoint.
  let clientId = process.env.NOVA_MCP_CLIENT_ID?.trim();
  let clientSecret = process.env.NOVA_MCP_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    if (!as.registration_endpoint) throw new Error("Nova offers no client registration; set NOVA_MCP_CLIENT_ID by hand.");
    const reg = await getJson<{ client_id: string; client_secret?: string }>(as.registration_endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Talent Universe (local)",
        redirect_uris: [REDIRECT],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      }),
    });
    clientId = reg.client_id;
    clientSecret = reg.client_secret;
  }

  // 3. Sign in through the browser (authorization code + PKCE).
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  const state = b64url(crypto.randomBytes(16));
  const authUrl = new URL(as.authorization_endpoint);
  authUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    resource: mcpUrl,
  }).toString();

  const code = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => (server.close(), reject(new Error("Timed out after 5 minutes waiting for the sign-in."))), 5 * 60_000);
    const server = http.createServer((req, res) => {
      const u = new URL(req.url ?? "/", REDIRECT);
      if (u.pathname !== "/callback") return void res.writeHead(404).end();
      const err = u.searchParams.get("error");
      const got = u.searchParams.get("code");
      const ok = !err && u.searchParams.get("state") === state && got;
      res.writeHead(ok ? 200 : 400, { "content-type": "text/plain; charset=utf-8" });
      res.end(ok ? "Signed in to Nova. You can close this tab." : `Sign-in failed: ${err ?? "state mismatch"}`);
      clearTimeout(timer);
      server.close();
      if (ok) resolve(got);
      else reject(new Error(`Sign-in failed: ${err ?? "state mismatch"}`));
    });
    server.listen(PORT, "127.0.0.1", () => {
      console.log(`Open this page to sign in to Nova (trying to open it for you):\n\n  ${authUrl}\n`);
      openBrowser(authUrl.toString());
    });
  });

  // 4. Exchange the code for tokens and save them.
  const tokens = await getJson<{ access_token: string; refresh_token?: string }>(as.token_endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT,
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret } : {}),
      code_verifier: verifier,
      resource: mcpUrl,
    }),
  });
  writeEnv({
    NOVA_MCP_TOKEN: tokens.access_token,
    NOVA_MCP_REFRESH_TOKEN: tokens.refresh_token ?? "",
    NOVA_MCP_CLIENT_ID: clientId,
    NOVA_MCP_CLIENT_SECRET: clientSecret ?? "",
  });
  fs.rmSync(path.join(process.cwd(), "data", "cache", "nova", "token.json"), { force: true }); // stale renewed token
  console.log(`Saved NOVA_MCP_TOKEN${tokens.refresh_token ? ", NOVA_MCP_REFRESH_TOKEN" : ""}, NOVA_MCP_CLIENT_ID and NOVA_MCP_CLIENT_SECRET to .env.local.`);
  console.log("Restart `npm run dev` so the app picks them up.");
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
