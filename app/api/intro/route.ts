import { NextResponse } from "next/server";
import { getIntro } from "@/lib/engine";
import { errorResponse, requireKey } from "../_util";

export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  try {
    const { personaId, matchId, via, shorter, previous } = await req.json();
    if (!matchId) return NextResponse.json({ error: "matchId is required" }, { status: 400 });
    const message = await getIntro({ personaId, matchId, via, shorter, previous });
    return NextResponse.json({ message });
  } catch (err) {
    return errorResponse(err);
  }
}
