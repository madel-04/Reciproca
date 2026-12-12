import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { claude } from "../claude";
import { loadEngineConfig } from "../config";

export interface JsonRequest<S extends z.ZodType> {
  /** Stable instructions (cached). */
  system: string;
  /** Per-request content. */
  user: string;
  schema: S;
  /** For logs and errors. */
  label: string;
}

export interface JsonResponse<T> {
  data: T;
  model: string;
  usage: { input: number; output: number; cacheRead: number };
}

/** The only thing engine code depends on, so tests can swap in a fake. */
export interface JsonLlm {
  generate<S extends z.ZodType>(req: JsonRequest<S>): Promise<JsonResponse<z.infer<S>>>;
}

export class LlmOutputError extends Error {}
export class LlmRefusalError extends Error {}

/**
 * Claude client: structured JSON validated with Zod, one retry on invalid output
 * (configurable), server-side refusal fallback, prompt caching on the system prompt.
 */
export class ClaudeJsonLlm implements JsonLlm {
  private client: Anthropic;
  private cfg = loadEngineConfig().llm;

  constructor(client?: Anthropic) {
    this.client = client ?? claude();
  }

  async generate<S extends z.ZodType>(req: JsonRequest<S>): Promise<JsonResponse<z.infer<S>>> {
    const attempts = 1 + this.cfg.json_retries;
    let lastError = "";
    for (let i = 0; i < attempts; i++) {
      const res = await this.client.beta.messages.parse({
        model: this.cfg.model,
        max_tokens: this.cfg.max_tokens,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: this.cfg.effort, format: betaZodOutputFormat(req.schema) },
        system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: req.user }],
      });

      if (res.stop_reason === "refusal") {
        throw new LlmRefusalError(`${req.label}: model refused (${res.stop_details?.category ?? "no category"})`);
      }
      const usage = {
        input: res.usage.input_tokens,
        output: res.usage.output_tokens,
        cacheRead: res.usage.cache_read_input_tokens ?? 0,
      };
      if (res.stop_reason === "max_tokens") {
        lastError = "output truncated at max_tokens";
        continue;
      }
      const parsed = req.schema.safeParse(res.parsed_output);
      if (parsed.success) return { data: parsed.data, model: res.model, usage };
      lastError = parsed.error.message.slice(0, 300);
    }
    throw new LlmOutputError(`${req.label}: invalid JSON after ${attempts} attempt(s): ${lastError}`);
  }
}
