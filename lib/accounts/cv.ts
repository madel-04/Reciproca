// The CV on a profile: one PDF per account, kept in the accounts db. The same rules as the
// attachments on the Background step (attach-cv branch): PDF only, checked by its contents,
// and small enough for one request on Vercel (which refuses requests over about 4.5 MB).
import type { AccountsDb } from "./store";

export const MAX_CV_MB = 3;
export const MAX_CV_BYTES = MAX_CV_MB * 1024 * 1024;

export type CvErrorCode = "cvMissing" | "cvNotPdf" | "cvTooBig";

/** A PDF says so near its start, whatever its name. */
export const isPdf = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");

/** What's wrong with an upload, or null. */
export function cvError(bytes: Uint8Array | null): CvErrorCode | null {
  if (!bytes || bytes.byteLength === 0) return "cvMissing";
  if (bytes.byteLength > MAX_CV_BYTES) return "cvTooBig";
  if (!isPdf(bytes)) return "cvNotPdf";
  return null;
}

/** A name safe to show and to send back: no path, no control characters, ends in .pdf, not too long. */
export function cleanFileName(raw: string): string {
  const base = (raw.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001f\u007f"]/g, "")
    .trim()
    .replace(/\.pdf$/i, "")
    .slice(0, 100)
    .trim();
  return `${base || "CV"}.pdf`;
}

/** Content-Disposition for a download: an ASCII fallback, plus the real name for browsers that read it. */
export function attachmentHeader(fileName: string): string {
  const ascii = fileName.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/[\\"]/g, "") || "CV.pdf";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export type CvInfo = { fileName: string; size: number; uploadedAt: number };

export function saveCv(db: AccountsDb, accountId: string, fileName: string, bytes: Uint8Array, now = Date.now()) {
  db.prepare(
    `INSERT INTO cv (account_id, file_name, size, bytes, uploaded_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(account_id) DO UPDATE SET file_name = excluded.file_name, size = excluded.size,
       bytes = excluded.bytes, uploaded_at = excluded.uploaded_at`,
  ).run(accountId, cleanFileName(fileName), bytes.byteLength, bytes, now);
}

/** The CV's name, size and date, without reading the file itself. */
export function cvInfo(db: AccountsDb, accountId: string): CvInfo | null {
  const row = db.prepare("SELECT file_name, size, uploaded_at FROM cv WHERE account_id = ?").get(accountId) as
    | { file_name: string; size: number; uploaded_at: number }
    | undefined;
  return row ? { fileName: row.file_name, size: row.size, uploadedAt: row.uploaded_at } : null;
}

export function cvFile(db: AccountsDb, accountId: string): { fileName: string; bytes: Uint8Array } | null {
  const row = db.prepare("SELECT file_name, bytes FROM cv WHERE account_id = ?").get(accountId) as
    | { file_name: string; bytes: Uint8Array }
    | undefined;
  return row ? { fileName: row.file_name, bytes: row.bytes } : null;
}

export function deleteCv(db: AccountsDb, accountId: string) {
  db.prepare("DELETE FROM cv WHERE account_id = ?").run(accountId);
}

/**
 * Only from this site's own pages. The session cookie is SameSite=Lax, so other sites' POSTs
 * don't carry it anyway; this is the second lock on the door.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches send it; requests without it are not from a page on another site
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
