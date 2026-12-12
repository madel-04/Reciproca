import { NextResponse } from "next/server";
import { isSiteLang } from "@/lib/site-language";
import { MAX_TEXT, translateTexts } from "@/lib/translate";
import { errorResponse } from "../_util";

/** More than one screen ever asks for at once. */
const MAX_TEXTS = 300;

// POST { lang, texts: string[] } → { texts: string[] }, the same texts in that language, in order.
// Works without an API key too: then only the saved demo translations are used (lib/translate.ts).
export async function POST(req: Request) {
  try {
    const { lang, texts } = await req.json();
    if (!isSiteLang(lang)) return NextResponse.json({ error: `Unknown language: ${String(lang)}` }, { status: 400 });
    if (!Array.isArray(texts) || texts.length > MAX_TEXTS || !texts.every((t) => typeof t === "string" && t.length <= MAX_TEXT))
      return NextResponse.json({ error: `texts must be up to ${MAX_TEXTS} strings of up to ${MAX_TEXT} characters` }, { status: 400 });
    return NextResponse.json({ texts: await translateTexts(texts, lang) });
  } catch (err) {
    return errorResponse(err);
  }
}
