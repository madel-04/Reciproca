# Talent Universe

Claude x Nova hackathon (networking challenge).

You describe a professional goal and what you already have. Claude finds your gaps, then finds people who solved the same problem, often in other industries. For each one you get a warm path through your network ("You → X → Y") and a short intro message.

## Setup

Requires Node 20+ (tested on Node 24).

```bash
npm install
cp .env.example .env.local      # then set ANTHROPIC_API_KEY=sk-ant-...
npm run dev                     # http://localhost:3000
```

No key yet? Click **Demo** (top right). The whole flow runs from a precomputed bundle in `data/demo/` without calling the API.

### Data scripts (run once, results are committed)

```bash
npm run enrich              # Claude enriches all 200 people → data/profiles.json  (~200 calls)
npm run enrich -- R001 R055 # only these ids
npm run enrich -- --force   # ignore the cache
npm run build-demo          # regenerate data/demo/R001.json through the live pipeline
npm run build-demo -- R076   # same for another demo persona (from lib/examples.ts)
npm run build-demo -- R076 --intros-only   # keep gaps/matches, redo only the intros
npm run build-demo -- R076 --missing-only  # keep all of it, add only the lenses and intros it lacks
npm run build-sky           # repaint the sky behind every screen (a second, no API calls)
```

`enrich` caches each person in `data/cache/enrich/<id>.json` (gitignored), so re-running only pays for people who are missing or failed. It runs 8 calls at a time (`ENRICH_CONCURRENCY`), with 3 attempts per person and exponential backoff. `data/profiles.json` is committed (all 200 enriched), so nobody needs to run it again.

Other commands: `npm run typecheck`, `npm run lint`, `npm run build`.

### Accounts and profiles

`/signup`, `/login` and `/profile`: email and password accounts, each with a profile (name, city, role, sector, about, skills, what they can offer, goals, LinkedIn). A profile can be filled in from one of the "Start as a real person" people. On the profile you can attach a CV (one PDF, up to 3 MB, checked by its contents; uploaded, downloaded and removed through `/profile/cv`). Claude then reads it (`/profile/cv/fields`, `lib/accounts/cv-reader.ts`) and the profile is completed and saved: empty fields take the CV's answer, lists gain what's new, nothing already written is overwritten. When logged in, "Use my profile" on the Goal and Background steps puts the profile's goals, or its role, about, skills and offers, into the box. You can also change your password (this logs out every other device). Nothing to set up: they live in `data/accounts.db` (SQLite, gitignored, created on first use; `ACCOUNTS_DB_PATH` moves it). On Vercel, where the code's folder is read-only, it goes in the temp folder instead: accounts work there but don't last (each server instance has its own, wiped when it stops), so lasting accounts on Vercel need a hosted database. If the db can't be opened at all, everyone is treated as logged out and the rest of the site works as before. Passwords are hashed with scrypt; the session cookie holds a random token and the db keeps only its SHA-256. Code: `lib/accounts/` and `components/account/`.

## How it works

| Step | Screen | API | What happens |
|---|---|---|---|
| 1 | Goal | — | One question: what they want to achieve. A menu of real personas from the kit fills in both questions and attaches their `personaId`. |
| 2 | Background | — | The other question: what they already have. Sending it starts the search. |
| 3 | Gaps | `POST /api/gaps` | Claude returns 3–4 typed gaps (people / knowledge / visibility / access / skill) plus one "You might be overlooking…" insight. If a persona is attached, its survey row and job history go into the prompt. So do the PDFs attached on the Background step (a CV, a portfolio). The user can reword a gap or add their own (`lib/gap-edits.ts`); those go to `/api/matches` like the others. |
| 4 | Universe | `POST /api/matches` (once per lens) | `lib/match.ts` scores all 200 profiles and gives each person to exactly one lens. Claude ranks the lens's top 40 (told who is reachable through a mutual contact), returns up to 5 with a one-sentence "why", and may return fewer if the rest are weak. `lib/graph.ts` adds warm paths and the Nova stub adds 1 wildcard. The screen shows 3 per lens. |
| — | Intro panel | `POST /api/intro` | Message of 60 words or fewer to the middle contact asking for an intro, or straight to the person if there's no path. Uses the target's and the go-between's P25 ("what makes you reply"). "Make it shorter" rewrites the current draft. |

Lenses:
- **Other industries** (teal): solved the same abstract problem in a *different* `area`.
- **Been there** (blue): similar situation in `cambios_recientes` / situations lived / career pivots.
- **Unusual paths** (pink): high `unusual_path_score` and career pivots.
- **Wildcard** (amber): one profile from outside the dataset (Nova, mocked for now).

### Code map

```
app/page.tsx                 → components/talent-universe.tsx (state for the 3-step flow + demo mode)
components/                  goal-screen, voice-input, attach-files, gaps-screen, universe-screen, universe-graph (react-force-graph-2d), match-card, contact-card, intro-panel
                             shared: space-backdrop (the camera move between steps), planet, brand (logo), notice (empty/error states)
app/globals.css              design tokens: colours, type scale (type-*), glass material, motion
lib/galaxy.ts                the live WebGL galaxy, run by lib/galaxy.worker.ts (which also holds the camera position for each screen)
                             public/space/galaxy.webp is a still of it, for computers without a fast GPU
scripts/build-sky.ts         paints the sky → public/space/ (only to change the look)
lib/constellations.ts        the constellations around the graph, and when each one lights up
lib/crowd.ts                 the people in the galaxy, and which of them turns into each person on the graph
lib/galaxy-stage.ts          how the graph directs the galaxy behind it, so one becomes the other
lib/planet.ts                draws a person's planet, the same in the graph, the list and the draft pop-up
lib/draft-history.ts         the draft's earlier versions, for undo (rewrites and edits by hand)
app/api/{gaps,matches,intro,demo}/route.ts
lib/engine.ts                getGaps / getMatches / getIntro (shared by the API routes and scripts/build-demo.ts)
lib/gap-edits.ts             the user's reworded and added gaps, applied on top of Claude's
lib/attachments.ts           attached PDFs: the limits, checked in the browser and on the server
lib/dictation.ts             voice input: the browser's speech recogniser, used by components/voice-input.tsx
lib/claude.ts                Anthropic SDK wrapper: askJSON (structured output via zod) and askText
lib/data.ts                  loads the kit JSON + profiles.json (heuristic fallback profiles if missing)
lib/graph.ts                 relationship graph, warmPath(from, to), contactsOf, doorsToCompanies
lib/visible-matches.ts       who the Universe screen shows, and which of them are top matches
lib/match.ts                 per-lens keyword-overlap scoring
lib/nova.ts                  Nova Recruiter stub (wildcard)
scripts/enrich.ts            one Claude call per person → data/profiles.json
scripts/build-demo.ts        regenerates data/demo/<personaId>.json
data/kit_hackathon_networking/  the kit (json/ is what the app reads)
```

## Decisions we made (so nobody has to ask)

- **Model**: `claude-sonnet-5-5` (newest Sonnet) at `effort: low`, to keep latency demo-friendly. Override with `CLAUDE_MODEL` / `CLAUDE_EFFORT` in `.env.local`.
- **Structured outputs** (zod schemas through `betaZodOutputFormat`) for gaps, rerank and enrichment, so there's no JSON parsing by hand.
- **Refusal fallback on**: requests go through `client.beta.messages` with `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`). If the model declines, the API retries on a fallback model inside the same call. Remove `FALLBACK()` in `lib/claude.ts` to turn it off.
- **`/api/gaps` streams** one JSON line per gap (`lib/gap-stream.ts` picks the finished ones out of Claude's half-written answer). The Gaps screen opens at once and each gap replaces a skeleton as it arrives; they can already be dropped or reworded, but adding one and moving on wait for the full answer. If it fails halfway, the gaps are discarded and the Background screen shows the error.
- **Single page, three steps** (state in one client component) instead of three routes, so going back keeps everything.
- **Voice input uses the browser's recogniser** (Chrome and Edge; the button is hidden elsewhere): no API key and no backend, but it needs internet, because the browser sends the audio to its maker's speech service. The microphone turns itself off after 15 seconds without a word.
- **Attached PDFs are never stored.** Up to 3, and 3 MB in total, because Vercel refuses requests over about 4.5 MB. They go to Claude with the gaps request as document blocks. Only their hashes enter the cache key, and those gaps (and their translations) are cached in memory, never on disk, as they can quote a CV. What comes after, like the matches for those gaps, is cached as usual.
- **Rewording a gap drops its "why"**, which explained the old title and would still steer the matching. Added gaps are sent as type `people`. In the demo, a reworded or added gap switches the matches from the precomputed bundle to a live search.
- **All four lenses on by default**, fetched in parallel and cached per lens. Toggling a lens off hides it without refetching.
- **Matches exclude your direct contacts.** They already sit on the inner ring, and the point is to discover new people. Recruiters get half score (a different product).
- **Warm path scoring**: edge weight = cercanía (Fuerte 1, Media 0.7, Débil 0.3) × confianza (Sí 1, Quizá 0.7, No 0.2). A 2-hop path is the product of its edges × 0.9. Labels: ≥0.6 warm, ≥0.3 lukewarm, otherwise cool. If no path exists within 2 hops, the card says "direct message" and the intro goes straight to the person.
- **"Doors"**: people in your network (up to 2 hops) who work or worked at your P26 target companies, shown under the graph. Those you didn't write in Goal or Background are listed apart, as "Doors into companies from your survey".
- **Your own text lets go of the example person** (`lib/example-text.ts`): once you clear or write over what a person filled in, the search stops using their survey and network. Small edits keep them, and so does a goal typed live for a person whose fields start empty (Sergio).
- **No company out of nowhere** (#105): the user only sees what they typed, so "your target companies" is only for the ones written in Goal or Background, and a company from the survey has to say it comes from there. With a person selected, Claude never writes "you said": it kept passing survey answers off as what they had typed. When it slips, `lib/you-said.ts` takes the claim out and keeps the fact. `lib/company-names.ts` decides which is which, for the prompt and the doors box alike; `lib/company-check.ts` checks the answers, in the tests for the demo bundles and in `npm run check-companies` for 5 live searches (needs the key).
- **The galaxy turns into your connections** (#69). Going into Universe, the camera rises until it looks straight down on the galaxy, centred where the graph puts "You". Then some of its stars, each in the colour of its lens, travel to their place and grow into your contacts and matches, with their lines, while the rest fades. The graph directs it through `lib/galaxy-stage.ts`, and both read the same crowd (`lib/crowd.ts`), so they are the same stars in the same spots. If lenses are still loading, a faint galaxy stays for the rest to come from.
- **Stars and constellations fill the sky the graph leaves free.** Small stars are scattered over the whole background, dimmer behind the graph. The smaller the graph, when zooming out or on a wide window, the more of them light up around it. They are real ones (`lib/constellations.ts`), pale and without names, so nobody takes their stars for people, and they keep clear of the graph and of anything lying over it.
- **Only warm paths carry light.** A path through a contact is a glowing curve from your colour to the lens's, with light travelling from you to the match. Someone with no path gets a thin dashed line that only breathes, so even a screen with one path isn't still and it's clear why a path matters. Nova people have no line. Pointing at someone, on the graph or in the list, lights up their whole path and dims the rest. The graph therefore draws all the time, except with reduced motion, where everything is in place at once and still.
- **Your contacts aren't planets.** They are small lights in your colour, inside a lit disc that the lens bar names as your network. Those who can introduce you to a match are bigger and have a ring; pointing at one lights up everyone they lead to. Clicking any of them, or choosing them under "Your network" in the list, opens their card: how you know each other, how close you are, who on the map they can introduce you to, and the target companies they are a door into (`lib/introductions.ts`). As grey planets, they looked like weaker matches.
- **The background is people, not space**: the galaxy is a crowd on clean orbits around "You", in the lens colours, with lines between those who are near each other. It replaced a realistic spiral, which looked good but made us look like a space website (#73).
- **Graph layout is fixed** (you at the centre, contacts on an inner ring, matches on an outer ring), not force-simulated, so it reads the same every time.
- **Top matches** are the 3 strongest people on screen, by match strength, with the warmer path breaking ties. Nobody under 50% counts, and neither do wildcards: their strength, if any, is Nova's own fit, on a different scale, so they stay last in the list. They glow in the graph and say "Top match" in the list, which is sorted the same way and opens on the strongest. Both use `lib/visible-matches.ts`, so they always agree.
- **Intro language** follows the sender's `idioma_respuesta` (Spanish for most personas), since recipients are people in Spain. The UI is in English.
- **Matches work without an API key**: the heuristic order is used and "why" falls back to the profile summary. Gaps and intros need the key and return a clear 503 otherwise.
- **Lens pools don't overlap**: each person goes to the lens where they score highest relative to that lens's top score, so the three parallel lens requests never return the same person.
- **Claude sees your network** when finding gaps (contacts and who's inside your target companies), which is where the "You might be overlooking…" insight usually comes from.
- **Intros never invent facts about the sender**: the prompt gets their real survey answers and job history, and anything offered in return must come from their P22 ("can help with").
- **Changing a draft**: `/api/intro` takes an `instruction` (the user's own words, up to 500 characters) with `previous`, the draft on screen. It can override length, tone and language, never the facts, and is never cached. The demo has only the original and the shorter version saved; any other change calls Claude live. A new draft is in the page's language; the menu in the pop-up changes only that message, by translating the draft on screen (`/api/localize` with `must`), hand edits included.
- If `data/profiles.json` is missing, `lib/data.ts` builds rough profiles from the raw rows, so a fresh clone still runs.
- Next.js 16 was scaffolded with `cacheComponents`, which we removed: the API reads local files and doesn't need it.

## What's mocked

- **Nova wildcard**: `lib/nova.ts` returns one of three hard-coded profiles, picked by keywords in the goal. Replace `findWildcard()` with the Nova Recruiter MCP call. Intros to wildcards go direct (no warm path).
- **`data/demo/<personaId>.json`**: one bundle per demo persona (`DEMO_PERSONAS` in `lib/examples.ts`: R001 Marisol T., the default, and R076 Sergio T.). Each is real pipeline output, frozen so the demo doesn't depend on the API, and served by `GET /api/demo?persona=<id>` (R001 when no id is given). Regenerate with `npm run build-demo -- <id>`, or add `--intros-only` to redo only the intros. Results vary between runs, so read the output before committing it. Bundles keep the mock wildcards: the build never calls Nova.
- The demo adds short artificial delays (0.3–0.8 s) so it feels like it's thinking.
- No auth, no database, no persistence. "You" is whichever persona you picked, or an anonymous user with no network.

## Known gaps / next steps

- R001 has only 2 contacts in `relaciones`, so most of her matches have no warm path. That's true to the data (she says so herself), and the demo leans into it. Personas with richer networks show more paths: that's why R076 (Sergio T.) is the second demo persona.
- Matching is keyword overlap. Embeddings over `problems_solved` would be the obvious upgrade.
- The recruiter check (`is_recruiter`) is a regex on `rol_actual` and finds 7 of the 8 recruiters.
