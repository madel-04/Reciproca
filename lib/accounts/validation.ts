// What the account forms accept. Pure, so the server checks it and the tests can too.
// Errors are codes, not sentences: the page shows each one in its own language (lib/i18n.ts → account.errors).
import { z } from "zod";

export type ErrorCode =
  | "emailInvalid"
  | "passwordShort"
  | "passwordWeak"
  | "passwordLong"
  | "nameRequired"
  | "tooLong"
  | "tooMany"
  | "linkedinInvalid"
  | "unknownPersona"
  | "passwordMismatch"
  | "samePassword";

/** Field → the first problem with it. */
export type FieldErrors<F extends string> = Partial<Record<F, ErrorCode>>;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, { error: "emailInvalid" })
  .pipe(z.email({ error: "emailInvalid" }));

// Long enough to matter, and capped: scrypt on a megabyte "password" is a cheap way to tie up the server.
const newPassword = z
  .string()
  .min(8, { error: "passwordShort" })
  .max(200, { error: "passwordLong" })
  .refine((p) => /\p{L}/u.test(p) && /\p{N}/u.test(p), { error: "passwordWeak" });

const name = z.string().trim().min(1, { error: "nameRequired" }).max(80, { error: "tooLong" });

export const SignupSchema = z.object({ name, email, password: newPassword });
// Log-in checks only the shape: whether the password is right is the store's job.
export const LoginSchema = z.object({ email, password: z.string().min(1, { error: "passwordShort" }).max(200, { error: "passwordLong" }) });

// The current password is only checked against the store; the new one follows the sign-up rules.
export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "passwordShort" }).max(200, { error: "passwordLong" }),
    newPassword: newPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], error: "passwordMismatch" })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ["newPassword"], error: "samePassword" });

const text = (max: number) => z.string().trim().max(max, { error: "tooLong" });

/** A textarea with one item per line: trimmed, no blanks, no repeats (ignoring case). */
export function splitLines(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const item = line.trim();
    const key = item.toLowerCase();
    if (item && !seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

const list = (maxItems: number, maxLength: number) =>
  z
    .string()
    .transform(splitLines)
    .pipe(z.array(z.string().max(maxLength, { error: "tooLong" })).max(maxItems, { error: "tooMany" }));

const linkedin = z
  .string()
  .trim()
  .max(200, { error: "tooLong" })
  .refine((v) => v === "" || isLinkedInUrl(v), { error: "linkedinInvalid" });

export function isLinkedInUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (u.hostname === "linkedin.com" || u.hostname.endsWith(".linkedin.com"));
  } catch {
    return false;
  }
}

export const ProfileSchema = z.object({
  name,
  headline: text(120),
  city: text(80),
  sector: text(80),
  about: text(1000),
  skills: list(20, 60),
  canHelpWith: list(10, 160),
  goals: list(10, 160),
  linkedin,
  personaId: z.string().trim().max(10, { error: "unknownPersona" }),
});

export type SignupInput = z.infer<typeof SignupSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type ProfileInput = z.infer<typeof ProfileSchema>;
export type ProfileField = keyof ProfileInput;

/** Parses the form, or says what's wrong with each field. */
export function parseForm<S extends z.ZodObject>(
  schema: S,
  data: Record<string, unknown>,
): { ok: true; data: z.infer<S> } | { ok: false; errors: FieldErrors<Extract<keyof z.infer<S>, string>> } {
  const r = schema.safeParse(data);
  if (r.success) return { ok: true, data: r.data };
  const errors: Record<string, ErrorCode> = {};
  for (const issue of r.error.issues) {
    const field = String(issue.path[0] ?? "");
    errors[field] ??= issue.message as ErrorCode;
  }
  return { ok: false, errors: errors as FieldErrors<Extract<keyof z.infer<S>, string>> };
}

/**
 * Where to go after logging in: only a path on this site, so a crafted link can't send someone
 * to another site ("//evil.example", "/\\evil.example", "https://…"). Anything else: the profile.
 */
export function safeNextPath(next: string): string {
  return /^\/(?![/\\])/.test(next) && !/[\r\n\t]/.test(next) ? next : "/profile";
}

/** The form's fields as plain strings (a missing field is ""). */
export function formFields<F extends string>(form: FormData, fields: readonly F[]): Record<F, string> {
  return Object.fromEntries(fields.map((f) => [f, String(form.get(f) ?? "")])) as Record<F, string>;
}
