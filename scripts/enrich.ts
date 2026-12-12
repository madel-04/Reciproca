/**
 * Enrich every person in the kit with one Claude call each and write data/profiles.json.
 *
 *   npm run enrich               # all 200, skips anyone already cached
 *   npm run enrich -- R001 R055  # only these ids
 *   npm run enrich -- --force    # ignore the cache
 *
 * Each result is cached in data/cache/enrich/<id>.json, so the script is safe to re-run
 * and only pays for people who are missing.
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { askJSON, MODEL } from "../lib/claude";
import { baseProfile, loadData, PROFILES_PATH, personaContext } from "../lib/data";
import type { Profile } from "../lib/types";

const CACHE_DIR = path.join(process.cwd(), "data", "cache", "enrich");
const CONCURRENCY = Number(process.env.ENRICH_CONCURRENCY ?? 8);
const MAX_ATTEMPTS = 3;

const EnrichSchema = z.object({
  role_en: z.string().describe("Current role (rol_actual) translated to concise English."),
  summary: z.string().describe("One line in English, max 20 words, what this person does and where."),
  problems_solved: z
    .array(z.string())
    .describe(
      "3-6 abstract, industry-agnostic problems this person has already solved or lived through, e.g. 'rebuilt a professional network after moving countries', 'moved from project management to sales'. English, max 10 words each.",
    ),
  transferable_skills: z.array(z.string()).describe("3-6 skills that transfer across industries. English."),
  situations_lived: z
    .array(z.string())
    .describe(
      "2-4 life/career situations they have been through (from cambios_recientes and trayectoria), e.g. 'laid off at 50+', 'returned to home city', 'went freelance'. English.",
    ),
  career_pivots: z
    .array(z.string())
    .describe("Career changes as 'from → to', e.g. 'nursing → teaching'. Empty if none. English."),
  unusual_path_score: z
    .number()
    .describe("0 = linear career, 1 = small shift, 2 = clear sector/role change, 3 = very unusual path."),
  can_help_with: z.array(z.string()).describe("What they can help others with (from p22 + mentoring topic). English."),
  mentoring_topic: z.string().describe("p22_tema_mentoria translated to English, or empty."),
  goals: z.array(z.string()).describe("Their networking goals (from p10), English."),
});

const SYSTEM = `You turn survey rows about Spanish professionals into structured profiles for a networking matcher.
The source text is in Spanish (sometimes Catalan or English). Write every output field in plain English.
Be concrete and faithful to the row: do not invent employers, degrees or facts that are not there.
problems_solved must be abstract and industry-agnostic so that someone in a different industry with the same problem would recognise it.`;

async function enrichOne(id: string): Promise<Profile> {
  const { byId } = loadData();
  const raw = byId.get(id)!;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const out = await askJSON(EnrichSchema, {
        system: SYSTEM,
        user: `Survey row and career history:\n\n${personaContext(id)}`,
        maxTokens: 4000,
      });
      const { role_en, ...rest } = out;
      return {
        ...baseProfile(raw),
        ...rest,
        role: role_en || baseProfile(raw).role,
        unusual_path_score: Math.max(0, Math.min(3, Math.round(out.unusual_path_score))),
        enriched: true,
      };
    } catch (err) {
      lastErr = err;
      const wait = 1000 * 2 ** attempt;
      console.warn(`  ${id}: attempt ${attempt} failed (${(err as Error).message}); retrying in ${wait}ms`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw lastErr;
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const only = args.filter((a) => /^R\d+$/.test(a));

  const { personas } = loadData();
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  const requested = only.length ? only : personas.map((p) => p.id);
  const ids = requested.filter((id) => force || !fs.existsSync(path.join(CACHE_DIR, `${id}.json`)));
  console.log(`Model ${MODEL}. ${ids.length} to enrich (${requested.length - ids.length} already cached). Concurrency ${CONCURRENCY}.`);

  let done = 0;
  const failed: string[] = [];
  for (let i = 0; i < ids.length; i += CONCURRENCY) {
    const batch = ids.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (id) => {
        try {
          const profile = await enrichOne(id);
          fs.writeFileSync(path.join(CACHE_DIR, `${id}.json`), JSON.stringify(profile, null, 2));
          done++;
          console.log(`✓ ${id} ${profile.name} (${done}/${ids.length})`);
        } catch (err) {
          failed.push(id);
          console.error(`✗ ${id}: ${(err as Error).message}`);
        }
      }),
    );
  }

  // Assemble profiles.json from everything cached (in dataset order).
  const profiles: Profile[] = [];
  for (const p of personas) {
    const f = path.join(CACHE_DIR, `${p.id}.json`);
    if (fs.existsSync(f)) profiles.push(JSON.parse(fs.readFileSync(f, "utf8")));
  }
  fs.writeFileSync(PROFILES_PATH, JSON.stringify(profiles, null, 2));
  console.log(`\nWrote ${profiles.length} profiles to ${path.relative(process.cwd(), PROFILES_PATH)}.`);
  if (failed.length) {
    console.log(`Failed: ${failed.join(" ")} — re-run the script to retry only these.`);
    process.exitCode = 1;
  }
}

main();
