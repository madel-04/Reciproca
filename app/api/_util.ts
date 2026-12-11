import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { ClaudeRefusal, hasApiKey } from "@/lib/claude";

export function requireKey() {
  if (hasApiKey()) return null;
  return NextResponse.json(
    { error: "ANTHROPIC_API_KEY is not set. Add it to .env.local, or use Demo mode." },
    { status: 503 },
  );
}

export function errorResponse(err: unknown) {
  console.error(err);
  if (err instanceof ClaudeRefusal) return NextResponse.json({ error: err.message }, { status: 422 });
  if (err instanceof Anthropic.RateLimitError)
    return NextResponse.json({ error: "Claude is rate limited, try again in a moment." }, { status: 429 });
  if (err instanceof Anthropic.AuthenticationError)
    return NextResponse.json({ error: "Invalid ANTHROPIC_API_KEY." }, { status: 401 });
  if (err instanceof Anthropic.APIError)
    return NextResponse.json({ error: `Claude API error ${err.status}: ${err.message}` }, { status: 502 });
  return NextResponse.json({ error: (err as Error).message ?? "Unknown error" }, { status: 500 });
}
