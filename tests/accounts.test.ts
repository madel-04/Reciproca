import { describe, expect, it } from "vitest";
import { attachmentHeader, cleanFileName, cvError, cvFile, cvInfo, deleteCv, MAX_CV_BYTES, saveCv } from "@/lib/accounts/cv";
import { cleanCvFields, mergeCvFields, profileAnswers, type CvFields, type ProfileValues } from "@/lib/accounts/fill";
import { hashPassword, verifyPassword } from "@/lib/accounts/password";
import { isPersonaChoice, PERSONA_CHOICES, profileFromPersona } from "@/lib/accounts/persona";
import {
  accountForToken,
  changePassword,
  checkCredentials,
  createAccount,
  createSession,
  deleteSession,
  EmailTakenError,
  getProfile,
  openAccountsDb,
  saveProfile,
  SESSION_DAYS,
} from "@/lib/accounts/store";
import { ChangePasswordSchema, LoginSchema, parseForm, ProfileSchema, safeNextPath, SignupSchema, splitLines } from "@/lib/accounts/validation";
import { getProfile as getDatasetProfile } from "@/lib/data";

const DAY = 24 * 60 * 60 * 1000;
const blankProfile = { name: "Ana", headline: "", city: "", sector: "", about: "", skills: "", canHelpWith: "", goals: "", linkedin: "", personaId: "" };

describe("sign-up and log-in validation", () => {
  it("accepts a good sign-up and normalises the email", () => {
    const r = parseForm(SignupSchema, { name: "  Ana López ", email: " Ana@Example.COM ", password: "secret123" });
    expect(r).toEqual({ ok: true, data: { name: "Ana López", email: "ana@example.com", password: "secret123" } });
  });

  it("names the first problem with each field", () => {
    const r = parseForm(SignupSchema, { name: " ", email: "not-an-email", password: "short1" });
    expect(r).toEqual({ ok: false, errors: { name: "nameRequired", email: "emailInvalid", password: "passwordShort" } });
  });

  it("wants a letter and a number in a new password, and caps its length", () => {
    expect(parseForm(SignupSchema, { name: "A", email: "a@b.co", password: "onlyletters" })).toMatchObject({ errors: { password: "passwordWeak" } });
    expect(parseForm(SignupSchema, { name: "A", email: "a@b.co", password: "12345678" })).toMatchObject({ errors: { password: "passwordWeak" } });
    expect(parseForm(SignupSchema, { name: "A", email: "a@b.co", password: `a1${"x".repeat(199)}` })).toMatchObject({ errors: { password: "passwordLong" } });
  });

  it("only checks the shape of a log-in password", () => {
    expect(parseForm(LoginSchema, { email: "a@b.co", password: "x" }).ok).toBe(true);
    expect(parseForm(LoginSchema, { email: "a@b.co", password: "" })).toMatchObject({ errors: { password: "passwordShort" } });
  });
});

describe("profile validation", () => {
  it("splits lists one per line, without blanks or repeats", () => {
    expect(splitLines(" Budgets \n\nbudgets\r\nCrew coordination\n")).toEqual(["Budgets", "Crew coordination"]);
  });

  it("parses lists and keeps empty fields empty", () => {
    const r = parseForm(ProfileSchema, { ...blankProfile, skills: "A\nB", goals: "Change jobs" });
    expect(r).toMatchObject({ ok: true, data: { name: "Ana", skills: ["A", "B"], canHelpWith: [], goals: ["Change jobs"], linkedin: "" } });
  });

  it("limits how many items and how long", () => {
    const many = Array.from({ length: 21 }, (_, i) => `skill ${i}`).join("\n");
    expect(parseForm(ProfileSchema, { ...blankProfile, skills: many })).toMatchObject({ errors: { skills: "tooMany" } });
    expect(parseForm(ProfileSchema, { ...blankProfile, about: "x".repeat(1001) })).toMatchObject({ errors: { about: "tooLong" } });
  });

  it("only takes https LinkedIn links", () => {
    expect(parseForm(ProfileSchema, { ...blankProfile, linkedin: "https://www.linkedin.com/in/ana" }).ok).toBe(true);
    expect(parseForm(ProfileSchema, { ...blankProfile, linkedin: "http://www.linkedin.com/in/ana" })).toMatchObject({ errors: { linkedin: "linkedinInvalid" } });
    expect(parseForm(ProfileSchema, { ...blankProfile, linkedin: "https://linkedin.com.evil.example/in/ana" })).toMatchObject({ errors: { linkedin: "linkedinInvalid" } });
    expect(parseForm(ProfileSchema, { ...blankProfile, linkedin: "javascript:alert(1)" })).toMatchObject({ errors: { linkedin: "linkedinInvalid" } });
  });
});

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/profile")).toBe("/profile");
    expect(safeNextPath("/?step=gaps")).toBe("/?step=gaps");
  });

  it("refuses anything that could leave the site", () => {
    for (const bad of ["", "profile", "//evil.example", "/\\evil.example", "https://evil.example", "/\t/evil.example"]) {
      expect(safeNextPath(bad)).toBe("/profile");
    }
  });
});

describe("passwords", () => {
  it("verifies the right password and refuses a wrong one", async () => {
    const stored = await hashPassword("secret123");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(stored).not.toContain("secret123");
    expect(await verifyPassword("secret123", stored)).toBe(true);
    expect(await verifyPassword("secret124", stored)).toBe(false);
  });

  it("salts each hash", async () => {
    expect(await hashPassword("same1234")).not.toBe(await hashPassword("same1234"));
  });

  it("treats a malformed hash as no match", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$whatever")).toBe(false);
  });
});

describe("accounts store", () => {
  it("creates an account with a profile, and logs in with any email case", async () => {
    const db = openAccountsDb(":memory:");
    const acc = await createAccount(db, { name: "Ana", email: "ana@example.com", password: "secret123" });
    expect(getProfile(db, acc.id)).toMatchObject({ email: "ana@example.com", name: "Ana", skills: [] });
    expect(await checkCredentials(db, "ANA@example.com", "secret123")).toEqual(acc);
    expect(await checkCredentials(db, "ana@example.com", "wrong1234")).toBeNull();
    expect(await checkCredentials(db, "nobody@example.com", "secret123")).toBeNull();
  });

  it("refuses a second account with the same email, in any case", async () => {
    const db = openAccountsDb(":memory:");
    await createAccount(db, { name: "Ana", email: "ana@example.com", password: "secret123" });
    await expect(createAccount(db, { name: "Ana 2", email: "Ana@Example.com", password: "secret456" })).rejects.toBeInstanceOf(EmailTakenError);
  });

  it("keeps only a hash of the session token, and ends sessions on expiry or log-out", async () => {
    const db = openAccountsDb(":memory:");
    const acc = await createAccount(db, { name: "Ana", email: "ana@example.com", password: "secret123" });
    const now = Date.UTC(2027, 0, 1);
    const { token, expiresAt } = createSession(db, acc.id, now);
    expect(expiresAt.getTime()).toBe(now + SESSION_DAYS * DAY);
    const stored = db.prepare("SELECT token_hash FROM session").all() as { token_hash: string }[];
    expect(stored.map((r) => r.token_hash)).not.toContain(token);

    expect(accountForToken(db, token, now + DAY)).toEqual(acc);
    expect(accountForToken(db, token, now + SESSION_DAYS * DAY)).toBeNull(); // expired
    expect(accountForToken(db, "made-up-token", now)).toBeNull();
    expect(accountForToken(db, undefined, now)).toBeNull();

    deleteSession(db, token);
    expect(accountForToken(db, token, now + DAY)).toBeNull();
  });

  it("saves and reads back a profile", async () => {
    const db = openAccountsDb(":memory:");
    const acc = await createAccount(db, { name: "Ana", email: "ana@example.com", password: "secret123" });
    const input = {
      name: "Ana López",
      headline: "Production manager",
      city: "Madrid",
      sector: "Audiovisual",
      about: "Moving into TV fiction.",
      skills: ["Budgets", "Crews"],
      canHelpWith: ["Introductions in Madrid"],
      goals: ["Change jobs"],
      linkedin: "https://www.linkedin.com/in/ana",
      personaId: "R076",
    };
    saveProfile(db, acc.id, input, 123);
    expect(getProfile(db, acc.id)).toEqual({ ...input, email: "ana@example.com", updatedAt: 123 });
  });
});

describe("changing the password", () => {
  const form = (currentPassword: string, newPassword: string, confirmPassword = newPassword) => ({ currentPassword, newPassword, confirmPassword });

  it("checks the new password like a sign-up, and that both copies match", () => {
    expect(parseForm(ChangePasswordSchema, form("old12345", "new12345")).ok).toBe(true);
    expect(parseForm(ChangePasswordSchema, form("old12345", "short1"))).toMatchObject({ errors: { newPassword: "passwordShort" } });
    expect(parseForm(ChangePasswordSchema, form("old12345", "new12345", "new12346"))).toMatchObject({ errors: { confirmPassword: "passwordMismatch" } });
    expect(parseForm(ChangePasswordSchema, form("same1234", "same1234"))).toMatchObject({ errors: { newPassword: "samePassword" } });
  });

  it("needs the current password, then ends every session", async () => {
    const db = openAccountsDb(":memory:");
    const acc = await createAccount(db, { name: "Ana", email: "ana@example.com", password: "secret123" });
    const phone = createSession(db, acc.id);

    expect(await changePassword(db, acc.id, "not-it-123", "fresh4567")).toBe("wrong");
    expect(accountForToken(db, phone.token)).toEqual(acc); // nothing changed

    expect(await changePassword(db, acc.id, "secret123", "fresh4567")).toBe("ok");
    expect(accountForToken(db, phone.token)).toBeNull();
    expect(await checkCredentials(db, "ana@example.com", "secret123")).toBeNull();
    expect(await checkCredentials(db, "ana@example.com", "fresh4567")).toEqual(acc);
  }, 30_000); // six scrypt hashes, each meant to be slow; more so with the whole suite running
});

describe("the CV", () => {
  const pdf = (size = 2000) => {
    const bytes = new Uint8Array(size).fill(32);
    bytes.set(new TextEncoder().encode("%PDF-1.7\n"), 0);
    return bytes;
  };

  it("takes a PDF up to the limit, judged by its contents", () => {
    expect(cvError(pdf())).toBeNull();
    expect(cvError(null)).toBe("cvMissing");
    expect(cvError(new Uint8Array())).toBe("cvMissing");
    expect(cvError(new TextEncoder().encode("<html>not a pdf</html>"))).toBe("cvNotPdf");
    expect(cvError(pdf(MAX_CV_BYTES + 1))).toBe("cvTooBig");
  });

  it("cleans the file name", () => {
    expect(cleanFileName("C:\\Users\\ana\\CV Ana López.PDF")).toBe("CV Ana López.pdf");
    expect(cleanFileName('../../etc/"passwd"')).toBe("passwd.pdf");
    expect(cleanFileName("notes")).toBe("notes.pdf");
    expect(cleanFileName("   .pdf")).toBe("CV.pdf");
  });

  it("downloads under its own name, with an ASCII fallback", () => {
    expect(attachmentHeader("CV Ana López.pdf")).toBe(`attachment; filename="CV Ana Lopez.pdf"; filename*=UTF-8''CV%20Ana%20L%C3%B3pez.pdf`);
  });

  it("keeps one per account: saves, replaces and removes it", async () => {
    const db = openAccountsDb(":memory:");
    const acc = await createAccount(db, { name: "Ana", email: "ana@example.com", password: "secret123" });
    expect(cvInfo(db, acc.id)).toBeNull();

    saveCv(db, acc.id, "first.pdf", pdf(1000), 1);
    saveCv(db, acc.id, "second.pdf", pdf(1500), 2);
    expect(cvInfo(db, acc.id)).toEqual({ fileName: "second.pdf", size: 1500, uploadedAt: 2 });
    const file = cvFile(db, acc.id)!;
    expect(file.fileName).toBe("second.pdf");
    expect(Buffer.from(file.bytes).equals(Buffer.from(pdf(1500)))).toBe(true);

    deleteCv(db, acc.id);
    expect(cvInfo(db, acc.id)).toBeNull();
    expect(cvFile(db, acc.id)).toBeNull();
  });
});

describe("filling in from a CV and from a profile", () => {
  const none: CvFields = { name: "", headline: "", city: "", sector: "", about: "", skills: [], canHelpWith: [], goals: [], linkedin: "" };
  const empty: ProfileValues = {
    name: "Ana", headline: "", city: "", sector: "", about: "", skills: "", canHelpWith: "", goals: "", linkedin: "", personaId: "",
  };

  it("fits what Claude read to the profile's limits", () => {
    const cv = cleanCvFields({
      ...none,
      headline: `Nurse ${"very ".repeat(40)}senior`,
      skills: ["Triage", "triage", ...Array.from({ length: 30 }, (_, i) => `Skill ${i}`)],
      linkedin: "https://evil.example/in/ana",
    });
    expect(cv.headline.length).toBeLessThanOrEqual(120);
    expect(cv.headline.endsWith(" ")).toBe(false);
    expect(cv.skills).toHaveLength(20);
    expect(cv.skills.filter((s) => s.toLowerCase() === "triage")).toHaveLength(1);
    expect(cv.linkedin).toBe("");
    expect(cleanCvFields({ ...none, linkedin: " https://www.linkedin.com/in/ana " }).linkedin).toBe("https://www.linkedin.com/in/ana");
  });

  it("fills what's empty and adds to lists, without overwriting", () => {
    const { values, filled } = mergeCvFields(
      { ...empty, city: "Valencia", skills: "Triage" },
      { ...none, name: "Ana López", headline: "Nurse at La Fe", city: "Madrid", skills: ["triage", "Wound care"] },
    );
    expect(values.name).toBe("Ana"); // already set
    expect(values.city).toBe("Valencia"); // already set
    expect(values.headline).toBe("Nurse at La Fe");
    expect(values.skills).toBe("Triage\nWound care");
    expect(filled).toEqual(["headline", "skills"]);
    expect(mergeCvFields(empty, none).filled).toEqual([]);
  });

  it("answers the first two questions from a profile", () => {
    const labels = { skills: "My skills", canHelpWith: "I can help with" };
    const p = { headline: "Nurse", sector: "Healthcare", city: "Valencia", about: "Ten years in A&E.", skills: ["Triage", "Teaching"], canHelpWith: ["Night shifts"], goals: ["Teach vocational courses", "Move to Valencia"] };
    expect(profileAnswers(p, labels)).toEqual({
      goal: "Teach vocational courses; Move to Valencia",
      have: "Nurse · Healthcare · Valencia\nTen years in A&E.\nMy skills: Triage, Teaching\nI can help with: Night shifts",
    });
    const blank = { headline: "", sector: "", city: "", about: "", skills: [], canHelpWith: [], goals: [] };
    expect(profileAnswers(blank, labels)).toEqual({ goal: "", have: "" });
  });
});

describe("filling a profile from a dataset person", () => {
  it("offers the Goal screen's people, each once", () => {
    const ids = PERSONA_CHOICES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(isPersonaChoice("R076")).toBe(true);
    expect(isPersonaChoice("R999")).toBe(false);
  });

  it("maps their facts onto valid profile fields", () => {
    const sergio = getDatasetProfile("R076")!;
    const p = profileFromPersona(sergio);
    expect(p).toMatchObject({ name: "Sergio T.", city: "Madrid", headline: sergio.role, personaId: "R076" });
    const asForm = { ...p, skills: p.skills.join("\n"), canHelpWith: p.canHelpWith.join("\n"), goals: p.goals.join("\n") };
    expect(parseForm(ProfileSchema, asForm).ok).toBe(true);
  });
});
