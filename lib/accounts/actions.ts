"use server";

// What the log-in, sign-up and profile forms do. Server Actions are public endpoints, so each
// one checks its input, and the profile ones check who is logged in.
import { redirect } from "next/navigation";
import { getProfile as getDatasetProfile } from "../data";
import { isPersonaChoice, profileFromPersona } from "./persona";
import { currentAccount, endSession, startSession } from "./session";
import { accountsDb, changePassword, checkCredentials, createAccount, EmailTakenError, saveProfile } from "./store";
import {
  ChangePasswordSchema,
  formFields,
  LoginSchema,
  parseForm,
  ProfileSchema,
  safeNextPath,
  SignupSchema,
  type FieldErrors,
  type ProfileField,
  type ProfileInput,
} from "./validation";

export type AuthState = {
  errors?: FieldErrors<"name" | "email" | "password">;
  /** A problem with the whole form rather than one field. */
  formError?: "emailTaken" | "badCredentials" | "server";
  /** What they typed, to put back in the form (never the password). */
  values?: { name?: string; email?: string };
};

export type ProfileState = {
  errors?: FieldErrors<ProfileField>;
  formError?: "server";
  /** When it was last saved, to say "Saved". */
  savedAt?: number;
};

const safeNext = (raw: FormDataEntryValue | null) => safeNextPath(typeof raw === "string" ? raw : "");

export async function signup(_prev: AuthState, form: FormData): Promise<AuthState> {
  const raw = formFields(form, ["name", "email", "password"] as const);
  const values = { name: raw.name, email: raw.email };
  const parsed = parseForm(SignupSchema, raw);
  if (!parsed.ok) return { errors: parsed.errors, values };
  try {
    const account = await createAccount(accountsDb(), parsed.data);
    await startSession(account.id);
  } catch (err) {
    if (err instanceof EmailTakenError) return { formError: "emailTaken", values };
    console.error(err);
    return { formError: "server", values };
  }
  redirect(safeNext(form.get("next")));
}

export async function login(_prev: AuthState, form: FormData): Promise<AuthState> {
  const raw = formFields(form, ["email", "password"] as const);
  const values = { email: raw.email };
  const parsed = parseForm(LoginSchema, raw);
  if (!parsed.ok) return { errors: parsed.errors, values };
  try {
    const account = await checkCredentials(accountsDb(), parsed.data.email, parsed.data.password);
    // One message for a wrong email and a wrong password: it doesn't say which accounts exist.
    if (!account) return { formError: "badCredentials", values };
    await startSession(account.id);
  } catch (err) {
    console.error(err);
    return { formError: "server", values };
  }
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  await endSession();
  redirect("/login");
}

const PROFILE_FIELDS = ["name", "headline", "city", "sector", "about", "skills", "canHelpWith", "goals", "linkedin", "personaId"] as const;

export async function updateProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/profile");
  const parsed = parseForm(ProfileSchema, formFields(form, PROFILE_FIELDS));
  if (!parsed.ok) return { errors: parsed.errors };
  if (parsed.data.personaId && !isPersonaChoice(parsed.data.personaId)) return { errors: { personaId: "unknownPersona" } };
  try {
    saveProfile(accountsDb(), account.id, parsed.data);
  } catch (err) {
    console.error(err);
    return { formError: "server" };
  }
  return { savedAt: Date.now() };
}

export type PasswordState = {
  errors?: FieldErrors<"currentPassword" | "newPassword" | "confirmPassword">;
  formError?: "wrongPassword" | "server";
  /** When it was changed, to say so and close the dialog. */
  changedAt?: number;
};

export async function changeMyPassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/profile");
  const parsed = parseForm(ChangePasswordSchema, formFields(form, ["currentPassword", "newPassword", "confirmPassword"] as const));
  if (!parsed.ok) return { errors: parsed.errors };
  try {
    const result = await changePassword(accountsDb(), account.id, parsed.data.currentPassword, parsed.data.newPassword);
    if (result === "wrong") return { formError: "wrongPassword" };
    // Every session ended, this one too: start a new one so they stay logged in here.
    await startSession(account.id);
  } catch (err) {
    console.error(err);
    return { formError: "server" };
  }
  return { changedAt: Date.now() };
}

/** A dataset person's facts, for the form to fill in. Nothing is saved until they press Save. */
export async function personaProfile(personaId: string): Promise<ProfileInput | null> {
  if (!(await currentAccount())) return null;
  if (!isPersonaChoice(personaId)) return null;
  const p = getDatasetProfile(personaId);
  return p ? profileFromPersona(p) : null;
}
