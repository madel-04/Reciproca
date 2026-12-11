import { NextResponse } from "next/server";
import { getGaps } from "@/lib/engine";
import { errorResponse, requireKey } from "../_util";

export async function POST(req: Request) {
  const missing = requireKey();
  if (missing) return missing;
  try {
    const { goal, have, personaId } = await req.json();
    if (!goal || typeof goal !== "string") return NextResponse.json({ error: "goal is required" }, { status: 400 });
    return NextResponse.json(await getGaps({ goal, have: have ?? "", personaId }));
  } catch (err) {
    return errorResponse(err);
  }
}
