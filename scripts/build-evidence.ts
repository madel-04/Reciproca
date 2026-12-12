/**
 * npm run evidence -- [--limit N] [--person R004,R062] [--force] [--concurrency 4] [--dry-run]
 * npm run evidence:report
 *
 * Builds the evidence index. Resumable: people with a successful run are skipped
 * unless --force. Each person is committed on its own, so Ctrl-C loses at most the
 * calls in flight.
 */
import { loadCapabilities } from "../lib/config";
import { openDb } from "../lib/db";
import {
  extractionSystemPrompt, extractionUserPrompt, indexPerson, loadProfileSources, markFailed,
  pendingPeople, recomputeEvidenceCounts,
} from "../lib/evidence/indexer";
import { buildEvidenceReport, formatEvidenceReport } from "../lib/evidence/report";
import { ClaudeJsonLlm } from "../lib/llm/client";

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const flag = (n: string) => argv.includes(n);

async function main(): Promise<void> {
  const db = openDb();
  const caps = loadCapabilities();

  if (flag("--report")) {
    console.log(formatEvidenceReport(buildEvidenceReport(db)));
    return;
  }

  const only = arg("--person")?.split(",").map((s) => s.trim()).filter(Boolean);
  let queue = pendingPeople(db, { force: flag("--force") || !!only, only });
  const limit = arg("--limit") ? Number(arg("--limit")) : undefined;
  if (limit) queue = queue.slice(0, limit);

  if (flag("--dry-run")) {
    const id = queue[0] ?? "R001";
    console.log("=== SYSTEM ===\n" + extractionSystemPrompt(caps));
    console.log("\n=== USER ===\n" + extractionUserPrompt(loadProfileSources(db, id)));
    return;
  }

  const concurrency = Number(arg("--concurrency") ?? 4);
  const llm = new ClaudeJsonLlm();
  let done = 0, failed = 0;
  console.log(`Indexing ${queue.length} people (concurrency ${concurrency})…`);

  const worker = async (): Promise<void> => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        const r = await indexPerson(db, llm, id, caps);
        done++;
        console.log(`  ✓ ${id}  ${r.verified.length}/${r.claimsTotal} verified` +
          (r.rejected.length ? `  (rejected: ${r.rejected.map((x) => x.reason).join(", ")})` : ""));
      } catch (err) {
        failed++;
        const msg = err instanceof Error ? err.message : String(err);
        markFailed(db, id, msg);
        console.log(`  ✗ ${id}  ${msg.slice(0, 160)}`);
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, worker));
  recomputeEvidenceCounts(db);
  console.log(`\nThis run: ${done} indexed, ${failed} failed.`);
  console.log(formatEvidenceReport(buildEvidenceReport(db)));
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
