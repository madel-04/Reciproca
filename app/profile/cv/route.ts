// The profile's CV: GET downloads it, POST uploads (or replaces) it, DELETE removes it.
// A Route Handler rather than a Server Action, because Server Actions take at most 1 MB.
import { currentAccount } from "@/lib/accounts/session";
import { accountsDb } from "@/lib/accounts/store";
import { attachmentHeader, cvError, cvFile, cvInfo, deleteCv, isSameOrigin, MAX_CV_BYTES, saveCv } from "@/lib/accounts/cv";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET() {
  const account = await currentAccount();
  if (!account) return json({ error: "Log in first." }, 401);
  const file = cvFile(accountsDb(), account.id);
  if (!file) return json({ error: "No CV." }, 404);
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": attachmentHeader(file.fileName),
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Not allowed." }, 403);
  const account = await currentAccount();
  if (!account) return json({ error: "Log in first." }, 401);
  // Refuse a big upload before reading it. The form's own overhead is small.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_CV_BYTES + 64 * 1024) return json({ code: "cvTooBig" }, 413);

  let file: File | null = null;
  try {
    const form = await req.formData();
    const value = form.get("cv");
    file = value instanceof File ? value : null;
  } catch {
    return json({ code: "cvMissing" }, 400);
  }
  if (file && file.size > MAX_CV_BYTES) return json({ code: "cvTooBig" }, 413);
  const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
  const code = cvError(bytes);
  if (code) return json({ code }, code === "cvTooBig" ? 413 : code === "cvNotPdf" ? 415 : 400);

  const db = accountsDb();
  saveCv(db, account.id, file!.name, bytes!);
  return json({ cv: cvInfo(db, account.id) });
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Not allowed." }, 403);
  const account = await currentAccount();
  if (!account) return json({ error: "Log in first." }, 401);
  deleteCv(accountsDb(), account.id);
  return json({ cv: null });
}
