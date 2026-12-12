import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PROJECT_ROOT } from "../config";

export type Db = DatabaseSync;

export const DEFAULT_DB_PATH = process.env.TM_DB_PATH ?? path.join(PROJECT_ROOT, "data", "talent.db");
const SCHEMA_PATH = path.join(PROJECT_ROOT, "lib", "db", "schema.sql");

/** Opens (and creates if needed) the database and applies the idempotent schema. */
export function openDb(dbPath: string = DEFAULT_DB_PATH): Db {
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  return db;
}

/** Runs fn inside a transaction; rolls back on error. */
export function tx<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

/** SQLite stores BOOLEAN as 0/1; normalise for callers. */
export const toBool = (v: unknown): boolean => v === 1 || v === true || v === "1";
