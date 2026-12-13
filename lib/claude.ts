// Thin wrapper around the Anthropic SDK. Server-only.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

// Newest Sonnet at the time of writing. Override with CLAUDE_MODEL in .env.local.
export const MODEL = process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5";

// Low effort keeps latency demo-friendly; these are short structured tasks.
const EFFORT = (process.env.CLAUDE_EFFORT ?? "low") as "low" | "medium" | "high";

// Server-side refusal fallback: if the model declines (rare for this domain), the API
// re-runs the request on a fallback model inside the same call.
const FALLBACK = (): { betas: Anthropic.Beta.AnthropicBeta[]; fallbacks: "default" } => ({
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
});

let client: Anthropic | null = null;
export function claude(): Anthropic {
  // Reads ANTHROPIC_API_KEY from the environment (.env.local is loaded by Next and by the scripts).
  client ??= new Anthropic();
  return client;
}

export class ClaudeRefusal extends Error {}

/** One call that must come back as JSON matching `schema` (structured outputs). */
export async function askJSON<S extends z.ZodType>(
  schema: S,
  // Text, or content blocks when there's more than text to send (a PDF, for one).
  opts: { system: string; user: string | Anthropic.Beta.BetaContentBlockParam[]; maxTokens?: number },
): Promise<z.infer<S>> {
  const res = await claude().beta.messages.parse({
    ...FALLBACK(),
    model: MODEL,
    max_tokens: opts.maxTokens ?? 8000,
    output_config: { effort: EFFORT, format: betaZodOutputFormat(schema) },
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  });
  if (res.stop_reason === "refusal") throw new ClaudeRefusal("Claude declined this request");
  if (res.parsed_output == null) throw new Error(`No parsed output (stop_reason: ${res.stop_reason})`);
  return res.parsed_output as z.infer<S>;
}

/** The message's content: the PDFs (base64) first, as Claude reads them best, then the text. */
export function withDocuments(user: string, documents: string[] = []): string | Anthropic.Beta.BetaContentBlockParam[] {
  if (!documents.length) return user;
  return [
    ...documents.map((data) => ({ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data } })),
    { type: "text", text: user },
  ];
}

/**
 * Like askJSON, but streamed: `onText` gets the JSON written so far after every chunk, so
 * callers can act on parts of the answer (e.g. each finished gap) before it is complete.
 * The return value is the final, schema-checked answer.
 * `documents`: PDFs in base64, which Claude reads before `user`.
 */
export async function streamJSON<S extends z.ZodType>(
  schema: S,
  opts: { system: string; user: string; documents?: string[]; maxTokens?: number; onText: (snapshot: string) => void },
): Promise<z.infer<S>> {
  const stream = claude().beta.messages.stream({
    ...FALLBACK(),
    model: MODEL,
    max_tokens: opts.maxTokens ?? 8000,
    output_config: { effort: EFFORT, format: betaZodOutputFormat(schema) },
    system: opts.system,
    messages: [{ role: "user", content: withDocuments(opts.user, opts.documents) }],
  });
  stream.on("text", (_delta, snapshot) => opts.onText(snapshot));
  const res = await stream.finalMessage();
  if (res.stop_reason === "refusal") throw new ClaudeRefusal("Claude declined this request");
  if (res.parsed_output == null) throw new Error(`No parsed output (stop_reason: ${res.stop_reason})`);
  return res.parsed_output as z.infer<S>;
}

/** One call that returns plain text. */
export async function askText(opts: { system: string; user: string; maxTokens?: number }): Promise<string> {
  const res = await claude().beta.messages.create({
    ...FALLBACK(),
    model: MODEL,
    max_tokens: opts.maxTokens ?? 4000,
    output_config: { effort: EFFORT },
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  });
  if (res.stop_reason === "refusal") throw new ClaudeRefusal("Claude declined this request");
  return res.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

export function hasApiKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}
