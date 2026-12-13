// The PDFs someone attaches to "What do you already have?": the limits, checked in the browser
// when they pick the files and again on the server (app/api/gaps). The files only live in
// memory: the tab's until it closes or reloads, and the server's during the request.

export const MAX_FILES = 3;
/** All files together, before base64. The app runs on Vercel, which refuses requests over about 4.5 MB. */
export const MAX_TOTAL_MB = 3;
export const MAX_TOTAL_BYTES = MAX_TOTAL_MB * 1024 * 1024;

/** Errors about the files, which the page says in its own language (lib/i18n.ts, goal.files). */
export type FileErrorCode = "files-type" | "files-count" | "files-total" | "files-unreadable";
export const isFileErrorCode = (code: unknown): code is FileErrorCode =>
  code === "files-type" || code === "files-count" || code === "files-total" || code === "files-unreadable";

type FileLike = { name: string; size: number; type: string; lastModified?: number };

const totalSize = (files: { size: number }[]) => files.reduce((sum, f) => sum + f.size, 0);
/** Some systems give no type, so the name decides then. The server looks at the contents. */
const looksLikePdf = (f: FileLike) => f.size > 0 && (f.type ? f.type === "application/pdf" : /\.pdf$/i.test(f.name));

/** Names of the files that were left out, by reason. */
export type Rejected = { type: string[]; count: string[]; total: string[] };

/** Add the picked files that fit and say which didn't, and why. The same file twice counts once. */
export function addFiles<F extends FileLike>(current: F[], picked: F[]): { files: F[]; rejected: Rejected } {
  const files = [...current];
  const rejected: Rejected = { type: [], count: [], total: [] };
  for (const f of picked) {
    if (files.some((g) => g.name === f.name && g.size === f.size && g.lastModified === f.lastModified)) continue;
    if (!looksLikePdf(f)) rejected.type.push(f.name);
    else if (files.length >= MAX_FILES) rejected.count.push(f.name);
    else if (totalSize(files) + f.size > MAX_TOTAL_BYTES) rejected.total.push(f.name);
    else files.push(f);
  }
  return { files, rejected };
}

/** A PDF says so near its start, whatever its name. */
export const isPdf = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");

/** The server's check of everything that arrived: what is wrong, or null. */
export function filesError(files: Uint8Array[]): { error: string; code: FileErrorCode; status: number } | null {
  if (files.length > MAX_FILES) return { error: `Attach up to ${MAX_FILES} files.`, code: "files-count", status: 400 };
  if (files.reduce((sum, f) => sum + f.byteLength, 0) > MAX_TOTAL_BYTES)
    return { error: `The files are over ${MAX_TOTAL_MB} MB in total.`, code: "files-total", status: 413 };
  if (!files.every(isPdf)) return { error: "Only PDF files can be attached.", code: "files-type", status: 415 };
  return null;
}
