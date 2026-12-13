import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type { FileErrorCode } from "@/lib/attachments";
import { ClaudeRefusal, hasApiKey } from "@/lib/claude";

/** `error`: what to say instead, where Demo mode is no way out. */
export function requireKey(error = "ANTHROPIC_API_KEY is not set. Add it to .env.local, or use Demo mode.") {
  if (hasApiKey()) return null;
  return NextResponse.json({ error }, { status: 503 });
}

/**
 * What to tell the client about an error, and with which status. `withFiles`: the request carried
 * PDFs, so Claude may have turned it down because of them; `code` lets the page say so in its language.
 */
export function errorInfo(err: unknown, opts: { withFiles?: boolean } = {}): { error: string; status: number; code?: FileErrorCode } {
  // Claude answers 400 for other reasons too (no credit left, say), so the message has to be about the document.
  if (opts.withFiles && err instanceof Anthropic.BadRequestError && /pdf|document|too long/i.test(err.message))
    return { error: "Claude couldn't read the attached files.", status: 422, code: "files-unreadable" };
  if (err instanceof ClaudeRefusal) return { error: err.message, status: 422 };
  if (err instanceof Anthropic.RateLimitError) return { error: "Claude is rate limited, try again in a moment.", status: 429 };
  if (err instanceof Anthropic.AuthenticationError) return { error: "Invalid ANTHROPIC_API_KEY.", status: 401 };
  if (err instanceof Anthropic.APIConnectionError) return { error: "Can't reach Claude. Check the internet connection.", status: 503 };
  if (err instanceof Anthropic.APIError) return { error: `Claude API error ${err.status}: ${err.message}`, status: 502 };
  return { error: (err as Error).message ?? "Unknown error", status: 500 };
}

export function errorResponse(err: unknown) {
  console.error(err);
  const { error, status } = errorInfo(err);
  return NextResponse.json({ error }, { status });
}
