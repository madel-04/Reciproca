// POST: reads the logged-in person's CV and returns the profile fields it fills in. Saves
// nothing: the profile page merges them into the form and saves that.
import { readCv } from "@/lib/accounts/cv-reader";
import { cvFile, isSameOrigin } from "@/lib/accounts/cv";
import { currentAccount } from "@/lib/accounts/session";
import { accountsDb, getProfile } from "@/lib/accounts/store";
import { hasApiKey } from "@/lib/claude";
import { errorInfo } from "../../../api/_util";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Not allowed." }, 403);
  const account = await currentAccount();
  if (!account) return json({ error: "Log in first." }, 401);
  // Without a key (Demo mode) the CV is still kept; it just isn't read.
  if (!hasApiKey()) return json({ error: "ANTHROPIC_API_KEY is not set." }, 503);
  const db = accountsDb();
  const file = cvFile(db, account.id);
  if (!file) return json({ error: "No CV." }, 404);
  const profile = getProfile(db, account.id);
  try {
    return json({ fields: await readCv(file.bytes, profile ?? undefined) });
  } catch (err) {
    console.error(err);
    const { error, status } = errorInfo(err);
    return json({ error }, status);
  }
}
