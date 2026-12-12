import fs from "node:fs";
import { NextResponse } from "next/server";
import { demoPath } from "@/lib/data";
import { DEMO_PERSONA } from "@/lib/examples";

// Serves a precomputed demo bundle (data/demo/<persona>.json) so the live demo never waits on Claude.
//   GET /api/demo               → the default persona (R001)
//   GET /api/demo?persona=R076  → another persona's bundle
export async function GET(req: Request) {
  const persona = new URL(req.url).searchParams.get("persona") || DEMO_PERSONA;
  const file = demoPath(persona);
  if (!file) return NextResponse.json({ error: "persona must be a persona id like R001" }, { status: 400 });
  if (!fs.existsSync(file)) return NextResponse.json({ error: `No demo bundle for ${persona}` }, { status: 404 });
  return new NextResponse(fs.readFileSync(file, "utf8"), { headers: { "content-type": "application/json" } });
}
