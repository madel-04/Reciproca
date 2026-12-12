/**
 * npm run import [-- --csv <dir>] [--db <path>] [--no-default-opt-in]
 *
 * Loads the demo CSVs into SQLite and seeds the capability taxonomy.
 */
import path from "node:path";
import { loadAreas, loadCapabilities, PROJECT_ROOT } from "../lib/config";
import { DEFAULT_DB_PATH, openDb } from "../lib/db";
import { runImport } from "../lib/import/importer";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const csvDir = arg("--csv") ?? path.join(PROJECT_ROOT, "data", "kit_hackathon_networking", "csv");
const dbPath = arg("--db") ?? DEFAULT_DB_PATH;
const defaultOptIn = !process.argv.includes("--no-default-opt-in");

const db = openDb(dbPath);
const s = runImport(db, { csvDir, areas: loadAreas(), capabilities: loadCapabilities(), defaultOptIn });
db.close();

const total = s.counts.person;
const pad = (v: string | number, n: number) => String(v).padEnd(n);
const table = (rows: [string, number][]) => rows.map(([k, n]) => `    ${pad(k, 34)} ${pad(n, 4)} de ${total}`).join("\n");

console.log(`
Import summary  (db: ${path.relative(PROJECT_ROOT, dbPath)}, csv: ${path.relative(PROJECT_ROOT, csvDir)})
──────────────────────────────────────────────────────────────
  Rows
${Object.entries(s.counts).map(([k, n]) => `    ${pad(k, 22)} ${n}`).join("\n")}

  Opted in (searchable)    ${s.optedIn} de ${total}${defaultOptIn ? "   (demo default: CSV has no opt_in column)" : ""}
  Evidence rows preserved  ${s.preservedEvidenceRows}

  People by area
${table(s.byArea)}

  People by seniority
${table(s.bySeniority)}

  Relations by trust (confianza_para_pedir_ayuda)
${s.relationsByTrust.map(([k, n]) => `    ${pad(k, 34)} ${n}`).join("\n")}
  People with no relations          ${s.peopleWithoutRelations} de ${total}
  People with no "Sí"-trust relation ${s.peopleWithoutTrustedRelation} de ${total}

  Recruiters detected (${s.recruiters.length})
${s.recruiters.map((r) => `    ${r.id}  ${r.role}`).join("\n")}

  Warnings: ${s.warnings.length}
${s.warnings.slice(0, 20).map((w) => `    - ${w}`).join("\n")}
`);
