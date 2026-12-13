// Accounts, their profiles and their sessions, in their own SQLite file (data/accounts.db,
// gitignored). Not the evidence database (lib/db): that one is rebuilt from the kit, and these are
// people's own accounts. Every function takes the db, so the tests use one in memory.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { PROJECT_ROOT } from "../config";
import { decoyHash, hashPassword, verifyPassword } from "./password";
import type { ProfileInput } from "./validation";

export type AccountsDb = DatabaseSync;

// On Vercel the code's folder is read-only: the temp folder is the only place a file can be
// written. It is wiped when the server instance stops and isn't shared between instances, so
// accounts there are for trying the feature out, not for keeping. Lasting accounts on Vercel
// need a hosted database.
export const ACCOUNTS_DB_PATH =
  process.env.ACCOUNTS_DB_PATH ??
  (process.env.VERCEL ? path.join(os.tmpdir(), "accounts.db") : path.join(PROJECT_ROOT, "data", "accounts.db"));

/** How long a log-in lasts. */
export const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS account (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS profile (
  account_id    TEXT PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  headline      TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT '',
  sector        TEXT NOT NULL DEFAULT '',
  about         TEXT NOT NULL DEFAULT '',
  skills        TEXT NOT NULL DEFAULT '[]',   -- JSON arrays of strings
  can_help_with TEXT NOT NULL DEFAULT '[]',
  goals         TEXT NOT NULL DEFAULT '[]',
  linkedin      TEXT NOT NULL DEFAULT '',
  persona_id    TEXT,                         -- the dataset person it was filled from, if any
  updated_at    INTEGER NOT NULL
);
-- The cookie holds a random token; only its SHA-256 is kept, so a copy of this file can't log anyone in.
CREATE TABLE IF NOT EXISTS session (
  token_hash  TEXT PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_account ON session(account_id);
-- One CV per account, a PDF checked by its contents (lib/accounts/cv.ts).
CREATE TABLE IF NOT EXISTS cv (
  account_id   TEXT PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
  file_name    TEXT NOT NULL,
  size         INTEGER NOT NULL,
  bytes        BLOB NOT NULL,
  uploaded_at  INTEGER NOT NULL
);
`;

export function openAccountsDb(dbPath: string = ACCOUNTS_DB_PATH): AccountsDb {
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (dbPath !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  return db;
}

// One connection for the server process; dev reloads keep it on globalThis instead of opening more.
// If the code's schema changed since it was opened (a reload after adding a table), the open
// connection gets the new tables too: every statement in SCHEMA is "IF NOT EXISTS".
const g = globalThis as { __talentAccounts?: { db: AccountsDb; schema: string } };
export function accountsDb(): AccountsDb {
  const open = g.__talentAccounts;
  if (!open) {
    g.__talentAccounts = { db: openAccountsDb(), schema: SCHEMA };
  } else if (open.schema !== SCHEMA) {
    open.db.exec(SCHEMA);
    open.schema = SCHEMA;
  }
  return g.__talentAccounts!.db;
}

// ---- Accounts

export type Account = { id: string; email: string };

export class EmailTakenError extends Error {
  constructor() {
    super("An account with this email already exists.");
  }
}

/** Creates the account and its profile (with just a name). Emails are compared ignoring case. */
export async function createAccount(db: AccountsDb, input: { name: string; email: string; password: string }, now = Date.now()): Promise<Account> {
  const passwordHash = await hashPassword(input.password);
  const id = randomUUID();
  db.exec("BEGIN");
  try {
    if (db.prepare("SELECT 1 FROM account WHERE email = ?").get(input.email)) throw new EmailTakenError();
    db.prepare("INSERT INTO account (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").run(id, input.email, passwordHash, now);
    db.prepare("INSERT INTO profile (account_id, name, updated_at) VALUES (?, ?, ?)").run(id, input.name, now);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return { id, email: input.email };
}

/** The account, if the email and password match. Unknown emails take as long as wrong passwords. */
export async function checkCredentials(db: AccountsDb, email: string, password: string): Promise<Account | null> {
  const row = db.prepare("SELECT id, email, password_hash FROM account WHERE email = ?").get(email) as
    | { id: string; email: string; password_hash: string }
    | undefined;
  if (!row) {
    await verifyPassword(password, await decoyHash());
    return null;
  }
  return (await verifyPassword(password, row.password_hash)) ? { id: row.id, email: row.email } : null;
}

/**
 * A new password, if the current one is right. Every session of the account ends, so a stolen
 * session or another logged-in device is logged out; the caller starts a fresh one for this device.
 */
export async function changePassword(db: AccountsDb, accountId: string, current: string, next: string): Promise<"ok" | "wrong"> {
  const row = db.prepare("SELECT password_hash FROM account WHERE id = ?").get(accountId) as { password_hash: string } | undefined;
  if (!row || !(await verifyPassword(current, row.password_hash))) return "wrong";
  const hash = await hashPassword(next);
  db.prepare("UPDATE account SET password_hash = ? WHERE id = ?").run(hash, accountId);
  db.prepare("DELETE FROM session WHERE account_id = ?").run(accountId);
  return "ok";
}

// ---- Sessions

const sha256 = (token: string) => createHash("sha256").update(token).digest("base64url");

/** A new session: the token goes in the cookie, its hash in the db. */
export function createSession(db: AccountsDb, accountId: string, now = Date.now()): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = now + SESSION_DAYS * DAY;
  db.prepare("DELETE FROM session WHERE account_id = ? AND expires_at <= ?").run(accountId, now); // tidy up old ones
  db.prepare("INSERT INTO session (token_hash, account_id, expires_at) VALUES (?, ?, ?)").run(sha256(token), accountId, expiresAt);
  return { token, expiresAt: new Date(expiresAt) };
}

/** The account a session token belongs to, while it hasn't expired. */
export function accountForToken(db: AccountsDb, token: string | undefined, now = Date.now()): Account | null {
  if (!token) return null;
  const row = db
    .prepare("SELECT a.id, a.email FROM session s JOIN account a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?")
    .get(sha256(token), now) as Account | undefined;
  return row ? { id: row.id, email: row.email } : null;
}

export function deleteSession(db: AccountsDb, token: string) {
  db.prepare("DELETE FROM session WHERE token_hash = ?").run(sha256(token));
}

// ---- Profiles

export type Profile = ProfileInput & { email: string; updatedAt: number };

type ProfileRow = {
  name: string;
  headline: string;
  city: string;
  sector: string;
  about: string;
  skills: string;
  can_help_with: string;
  goals: string;
  linkedin: string;
  persona_id: string | null;
  updated_at: number;
  email: string;
};

const parseList = (json: string): string[] => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

export function getProfile(db: AccountsDb, accountId: string): Profile | null {
  const row = db
    .prepare("SELECT p.*, a.email FROM profile p JOIN account a ON a.id = p.account_id WHERE p.account_id = ?")
    .get(accountId) as ProfileRow | undefined;
  if (!row) return null;
  return {
    email: row.email,
    name: row.name,
    headline: row.headline,
    city: row.city,
    sector: row.sector,
    about: row.about,
    skills: parseList(row.skills),
    canHelpWith: parseList(row.can_help_with),
    goals: parseList(row.goals),
    linkedin: row.linkedin,
    personaId: row.persona_id ?? "",
    updatedAt: row.updated_at,
  };
}

export function saveProfile(db: AccountsDb, accountId: string, p: ProfileInput, now = Date.now()) {
  db.prepare(
    `UPDATE profile SET name = ?, headline = ?, city = ?, sector = ?, about = ?, skills = ?, can_help_with = ?, goals = ?,
       linkedin = ?, persona_id = ?, updated_at = ? WHERE account_id = ?`,
  ).run(
    p.name,
    p.headline,
    p.city,
    p.sector,
    p.about,
    JSON.stringify(p.skills),
    JSON.stringify(p.canHelpWith),
    JSON.stringify(p.goals),
    p.linkedin,
    p.personaId || null,
    now,
    accountId,
  );
}
