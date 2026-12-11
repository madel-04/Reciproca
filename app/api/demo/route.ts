import fs from "node:fs";
import { NextResponse } from "next/server";
import { DEMO_PATH } from "@/lib/data";

// Serves the precomputed demo bundle (data/demo.json) so the live demo never waits on Claude.
export async function GET() {
  if (!fs.existsSync(DEMO_PATH)) return NextResponse.json({ error: "data/demo.json not found" }, { status: 404 });
  return new NextResponse(fs.readFileSync(DEMO_PATH, "utf8"), { headers: { "content-type": "application/json" } });
}
