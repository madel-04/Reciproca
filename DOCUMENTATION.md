# Talent Universe: Project Documentation

| | |
|---|---|
| **Project** | Talent Universe (repository `madel-04/Reciproca`) |
| **Context** | Claude x Nova hackathon, networking challenge |
| **Snapshot** | Commit `57d9276` on `main`, 12 December 2026 |
| **Sources** | Source code, configuration, test suite, Git history and GitHub issues of this repository |

**How to read this document.** Every feature, number and limitation below was checked against the repository. Each capability carries one of three status labels:

| Status | Meaning |
|---|---|
| **Implemented** | In the code, reachable in the application, and covered by tests or checked by hand. |
| **Partial** | Code exists, but it is not connected to the application, or only part of it is exposed to the user. |
| **Planned** | Not in the code. Listed in an open GitHub issue or identified as a limitation. |

Where something could not be verified from the repository, the document says so explicitly.

---

## Contents

1. [Project Overview](#1-project-overview)
2. [Business Problem and Objectives](#2-business-problem-and-objectives)
3. [Project Scope](#3-project-scope)
4. [System Architecture](#4-system-architecture)
5. [Technologies and Tools](#5-technologies-and-tools)
6. [Main Features and Functionalities](#6-main-features-and-functionalities)
7. [Implementation Methodology](#7-implementation-methodology)
8. [Challenges and Solutions](#8-challenges-and-solutions)
9. [Results and Achievements](#9-results-and-achievements)
10. [Future Improvements](#10-future-improvements)

Appendix: [Glossary](#appendix-a-glossary) · [Running the project](#appendix-b-running-the-project)

---

## 1. Project Overview

### Purpose

Talent Universe helps a professional reach a career goal through other people. The user describes what they want to achieve and what they already have. The application then answers three questions:

1. **What is missing?** It names 3 or 4 concrete gaps between the goal and the user's current position, plus one asset the user may be overlooking.
2. **Who has already solved this?** It finds people who faced the same problem, including people from other industries, and up to three additional people from outside the dataset through Nova, a recruiting platform.
3. **How do I reach them?** For each person it shows a route through the user's own network (for example, "You → Lucía V. → Mercedes L."), and drafts a short introduction message that opens with something the user can offer in return.

### Vision

The guiding idea, visible in the code and the prompts, is **give before you ask**: networking works better when the first message offers something concrete instead of only asking for help. The second idea is that **the most useful contacts are often outside your own field**. That is why one of the three search angles looks only at other industries.

### How it looks

The results are presented as a "universe". The user sits at the centre, their existing contacts on an inner ring, and the recommended people on outer rings. The closer a person is to the centre, the stronger the match. Each person is drawn as a small planet, with one colour per search angle. On entering, stars of the animated galaxy behind the previous screen travel to their place and become these people. A route through a contact is a glowing line with light travelling along it from the user to the match; someone with no route gets a faint dashed line.

### The data

The application works on the hackathon kit: 200 survey responses about professional networking in Spain, with 415 relationships between those people, 788 job-history entries and 655 companies. According to the kit's own notes (`data/kit_hackathon_networking/LEEME.md`), the profiles are based on real career paths of professionals in Spain, **anonymised**: names and companies are invented, dates are shifted, and the survey answers are simulated from each career path.

---

## 2. Business Problem and Objectives

### The problem

- **People look for help in the wrong places.** Advice usually points to peers in the same field. Someone who already solved the same problem in another industry is often more useful, but hard to find.
- **Useful routes go unnoticed.** A person may be reachable through a contact the user has not thought of, such as a former colleague or a dormant tie.
- **Cold messages get few replies,** especially when they only ask for something.

These statements describe the problem the project sets out to solve. The repository contains no user research that measures them. User interviews are planned in issue #24 and have not been done.

### Objectives

The objectives below are taken from the project's own rules, as written in the README and in the code. The right-hand column shows how far the code meets each one.

| Objective | How the code addresses it | Status |
|---|---|---|
| **Recommend only with evidence** | Match strength, warm paths and the "what you can offer" line are computed in code from survey answers. | Implemented |
| **The AI model never decides the score** | Claude picks and orders up to 5 people from a shortlist built in code. The match strength shown, and the distance in the graph, are computed in code (`Match.score`, "never set by Claude", `lib/types.ts`). Nova people keep Nova's own order. | Implemented |
| **Never overstate** | Prompts forbid inventing facts about the sender or the recipient. The "what you can offer" line comes from a fixed table and is left out when nothing fits. | Implemented |
| **Evidence quotes are verbatim and checked in code** | A separate pipeline accepts a capability only if its supporting quote appears word for word in the person's profile. | Partial: built and tested, not used by the application (§6.9) |
| **Privacy: only people who opted in are searchable** | The database schema has an `opt_in` column. The application reads the kit's JSON files directly and does not apply it. | Partial (§10) |
| **A live demo that does not fail** | A demo mode with prepared results, a response cache, and fallbacks for every external service. | Implemented |

---

## 3. Project Scope

### Implemented

- A single-page application in three steps: **Goal → Gaps → Universe**, plus a side panel for the introduction message.
- Four server endpoints: `/api/gaps`, `/api/matches`, `/api/intro`, `/api/demo`.
- Matching over the 200 kit profiles through three search angles ("lenses"), with routes through the relationship network.
- Up to three live "wildcards" per search from the Nova Recruiter platform, with built-in example profiles as a fallback.
- A demo mode that runs the whole flow with no AI or Nova calls.
- Voice input for the goal (Chrome and Edge).
- Offline data scripts: profile enrichment with Claude, demo-bundle generation, and the evidence pipeline.

### Partial

- **Evidence engine:** database, import, quote verification and reporting exist and are tested, but the application's matching does not use them (§6.9).
- **Reconnecting with dormant contacts:** detection and the message mode exist on the server; there is no screen for them yet (issue #9).
- **Streaming of gaps:** the server sends each gap as soon as it is ready; the screen still waits for all of them (issue #18).

### Out of scope

- User accounts, sign-in and saved sessions. The README states: "No auth, no database, no persistence."
- Sending messages. The application drafts them; the user copies them.
- Contacting Nova candidates. The application only searches Nova and never uses its outreach tools.
- Deployment. The repository has no deployment configuration. Whether the application was ever deployed **could not be verified**.

---

## 4. System Architecture

### 4.1 Overview

The application is a single **Next.js** project. The same codebase holds the user interface, which runs in the browser, and the server endpoints, which call Claude and Nova. There is no separate backend service and no database server.

```
┌──────────────────────── Browser ────────────────────────┐
│  Goal screen ─► Gaps screen ─► Universe screen ─► Intro panel
└──────┬──────────────┬───────────────┬──────────────┬─────┘
       │ POST         │ POST          │ POST         │ GET
       │ /api/gaps    │ /api/matches  │ /api/intro   │ /api/demo
       │ (streamed)   │ (one per lens)│              │ (prepared results)
┌──────▼──────────────▼───────────────▼──────────────▼─────┐
│  Next.js route handlers  ── response cache (lib/cache.ts) │
│                    │                                      │
│             lib/engine.ts  (gaps · matches · intros)      │
│        ┌───────────┼──────────────┬──────────────┐        │
│   lib/claude.ts  lib/match.ts   lib/graph.ts   lib/give-back.ts
│   (Claude API)   (lens scoring) (warm paths)   (offer table)
│                                                           │
│   lib/nova.ts ─► lib/nova-mcp.ts ─► Nova Recruiter (MCP)  │
│        └── built-in example profiles if Nova is unavailable
└───────────────────────────────────────────────────────────┘
Data files: kit JSON · data/profiles.json · data/demo/*.json · data/cache/ (not committed)
```

### 4.2 Request flow

| Step | Screen | Endpoint | What happens |
|---|---|---|---|
| 1 | Goal | none | The user types or dictates a goal and what they already have, or picks an example persona from the kit. |
| 2 | Gaps | `POST /api/gaps` | Claude returns 3–4 gaps, each typed as *people*, *knowledge*, *visibility*, *access* or *skill*, plus one "You might be overlooking…" sentence. When a persona is chosen, their survey answers and network go into the prompt. The answer is streamed, one gap at a time. |
| 3 | Universe | `POST /api/matches`, once per lens, in parallel | Code scores all profiles and keeps the top 40 per lens. Claude selects up to 5 and writes a one-sentence reason for each. Code adds the warm path, the "what you can offer" line and the match strength. The endpoint adds up to 3 Nova wildcards. The screen shows 3 people per lens. |
| 4 | Intro panel | `POST /api/intro` | Claude drafts a message of at most 60 words, to the middle contact when a route exists, otherwise straight to the person. "Make it shorter" rewrites the current draft. |
| — | Demo | `GET /api/demo?persona=<id>` | Returns prepared results for persona R001 or R076. |

### 4.3 Main modules

| Area | Module | Responsibility |
|---|---|---|
| Interface | `components/talent-universe.tsx` | Holds the state of the three steps and demo mode. |
| | `components/universe-graph.tsx`, `lib/graph-layout.ts` | Draws the universe with a fixed layout: contacts on a ring of radius 110; matches between radius 170 (100% match) and 400 (0%). |
| | `components/match-card.tsx`, `components/intro-panel.tsx` | Person cards and the message panel. |
| | `lib/crowd.ts`, `lib/galaxy.ts`, `lib/galaxy.worker.ts`, `lib/galaxy-stage.ts`, `lib/planet.ts` | Animated galaxy background, how it turns into the graph, and planet drawings. |
| | `lib/dictation.ts`, `components/voice-input.tsx` | Voice input. |
| Engine | `lib/engine.ts` | Gaps, matches and intros; shared by the endpoints and the demo-bundle script. |
| | `lib/claude.ts` | Calls to Claude with validated, structured answers. |
| | `lib/match.ts` | Scores each profile for each lens. |
| | `lib/graph.ts`, `lib/hidden-ties.ts`, `lib/hop-label.ts` | Relationship network, routes, inferred ex-colleague ties, readable route labels. |
| | `lib/give-back.ts` | Decides what the user can offer each person. |
| Integrations | `lib/nova.ts`, `lib/nova-mcp.ts`, `scripts/nova-login.ts` | Nova search, its connection protocol, and the one-time sign-in. |
| | `lib/cache.ts` | Stores answers so a repeated request needs no new AI call. |
| Data | `lib/data.ts` | Loads the kit, the enriched profiles and the demo bundles. |
| Evidence engine | `lib/db`, `lib/import`, `lib/evidence`, `lib/llm`, `lib/config.ts`, `config/*.yaml` | Offline pipeline over SQLite (§6.9). Not used by the endpoints above. |

---

## 5. Technologies and Tools

Versions are those installed in the project (`package.json` and `node_modules`).

### Languages and runtime

| Technology | Version | Use |
|---|---|---|
| TypeScript | 5.9.3 | All application code, scripts and tests. |
| Node.js | ≥ 22.13 (required by `package.json`) | Server runtime and scripts. |
| SQL (SQLite) | built into Node (`node:sqlite`) | Schema and queries of the evidence engine only. |

### Frameworks and libraries

| Technology | Version | Use |
|---|---|---|
| Next.js (App Router, Turbopack, React Compiler) | 16.5.1 | Pages, server endpoints, build. |
| React / React DOM | 19.3.1 | User interface. |
| Tailwind CSS (with `@tailwindcss/turbopack`, `tw-animate-css`) | 4.3.3 | Styling and design tokens (`app/globals.css`). |
| shadcn components on `@base-ui/react`; `class-variance-authority`; `lucide-react` icons | 4.24 / 1.9.0 / 0.7.1 / 1.90.0 | Buttons, side panel, loading placeholders, icons. |
| `react-force-graph-2d` | ^1.29.3 | Draws the universe graph on a canvas, with a fixed layout. |
| Zod | 4.6.7 | Validates every AI answer and every configuration file. |
| `csv-parse`, `yaml` | ^7.0.3 / ^2.9.1 | Reads the kit's CSV files and the YAML configuration. |

### AI and external services

| Technology | Use |
|---|---|
| **Anthropic TypeScript SDK** (`@anthropic-ai/sdk` 1.20.0) | Calls Claude with structured outputs (answers forced into a Zod schema), streaming, and a server-side fallback model if Claude declines a request. |
| **Claude models** | `claude-sonnet-5-5` at low effort in the application (`lib/claude.ts`); `claude-opus-5-5` at medium effort in the evidence pipeline (`config/engine.yaml`). Both can be overridden. |
| **Nova Recruiter, through MCP** | People search outside the dataset. MCP (Model Context Protocol) is an open protocol for connecting applications to tools. The client is written by hand in `lib/nova-mcp.ts`, over HTTP with OAuth 2.0 sign-in. |

### Browser technologies

| Technology | Use |
|---|---|
| WebGL2, Web Workers, `OffscreenCanvas` | Draws the animated galaxy without slowing the page. |
| Web Speech API | Voice input, using the browser's own speech recogniser. |

### Development tools

| Tool | Version | Use |
|---|---|---|
| Vitest | 5.1.2 | Unit and integration tests. |
| ESLint (`eslint-config-next`) | 10.17.0 | Linting. |
| `tsx` | 4.23.15 | Runs the TypeScript scripts. |
| `sharp` (included with Next.js) | n/a | Produces the galaxy images in `scripts/build-galaxy.ts`. |
| Git and GitHub | n/a | Version control, issues and pull requests. |
| Claude Code | n/a | AI coding assistant. The shared `.claude/settings.json` turns off its attribution in commits and pull requests. |

No continuous-integration service, container or deployment configuration is present in the repository.

---

## 6. Main Features and Functionalities

### 6.1 Goal input and voice — Implemented

- Free-text fields for the goal and for "what you already have", or one of four example personas from the kit: R055, R127, R181 and R076 (`lib/examples.ts`). Choosing one fills in the fields and uses that person's network.
- **Voice input** uses the browser's speech recogniser, so it needs no API key and no server. The button appears only where supported (Chrome and Edge), and the microphone stops after 15 seconds of silence. Speech is processed by the browser's maker, so it needs an internet connection.

### 6.2 Gap analysis — Implemented (one-by-one display Planned)

- Claude returns 3 or 4 gaps. Each has a type, a title of at most 8 words and a one-sentence explanation addressed to the user.
- When a persona is chosen, the prompt includes their survey answers, their contacts, and who in their network is connected to the companies they want to reach. This is usually where the "You might be overlooking…" insight comes from.
- **Streaming.** The endpoint sends one line per finished gap while Claude is still writing (`lib/gap-stream.ts` picks complete gaps out of the partial answer), and finally the full answer. The screen currently waits for the full answer; showing gaps as they arrive is issue #18.

### 6.3 Matching through three lenses — Implemented

A **lens** is one way of looking for relevant people. Each lens has its own scoring rule in `lib/match.ts`, based on shared keywords (words are lower-cased, accents removed, common words dropped and endings trimmed). No embeddings or semantic search are used.

| Lens | Colour | Who it finds | Scoring rule (simplified) |
|---|---|---|---|
| **Other industries** | Teal | People who solved the same kind of problem in a **different** sector | Problem overlap × 3, only for people from another sector; reduced by up to half when the job titles are too similar. |
| **Been there** | Blue | People who went through a similar situation or career change | Situation overlap × 3, plus problem overlap, plus who the user wants to meet and what the person offers. |
| **Unusual paths** | Pink | People with unconventional careers | Unusual-path score × 0.6, plus problem overlap × 2, plus a bonus for career changes, plus the same "who and what" terms. |
| **Wildcard** | Amber | People outside the dataset, from Nova | See §6.7. |

Further rules applied in code:

- **No duplicates across lenses.** Each person goes to the lens where they score best relative to that lens's top score.
- **Existing contacts are excluded.** They already appear on the inner ring.
- **Claude selects, code scores.** Claude chooses up to 5 of the 40 best candidates per lens and may return fewer if the rest are weak. Without an API key the code's own order is used, and the explanation falls back to the profile summary.
- **Match strength** (0–100%) is relative to the best candidate in the same lens: 100% is the best one found, not a perfect match. Claude may leave that person out, so a lens can have nobody at 100%. The map and the list show no percentages, because the distance and the order already say who is stronger and a number reads as a grade. Each person's card has theirs, with a line saying what it means.

### 6.4 Warm paths, hidden ties and "doors" — Implemented

A **warm path** is a route to a person through people the user already knows.

- **How strong a link is** (`lib/graph.ts`): closeness (strong 1, medium 0.7, weak 0.3) × trust (yes 1, maybe 0.7, no 0.2) × type of relationship × how recently they spoke.
- **Routes** of up to two steps are found and rated *strong* (score ≥ 0.5), *medium* (≥ 0.25) or *weak*. Each step gets a readable caption, such as how the two people know each other.
- **Hidden ties** (`lib/hidden-ties.ts`): two people who worked at the same company at the same time, but are not linked in the relationship data, are added as former colleagues and marked as inferred.
- **Doors:** people in the user's network, up to two steps away, who work or worked at the companies the user wants to reach. They are listed under the graph as "Doors into your target companies" when the user wrote those companies in Goal or Background, and as "Doors into companies from your survey" when only their survey names them.
- **Dormant contacts** (trusted and close, but not contacted for over a year) are detected, and the intro endpoint has a `reconnect` mode that writes a message of at most 40 words asking for nothing. **Partial:** no screen exposes this yet (issue #9).

### 6.5 "What you can offer" — Implemented

- `lib/give-back.ts` matches what the user says they can help with (survey question P22) against what the other person wants from networking (P10), using a fixed table. Some pairs apply only when both people share a sector or a city.
- The result is a short sentence, for example "Introduce them to people in your network: they want to find clients". When no pair fits, nothing is shown; the code never stretches a weak match.
- A person with an offer gets a 10% scoring bonus.
- The offer appears on the person's card and in the message panel as "What you can offer".

### 6.6 Introduction messages — Implemented

- The prompt is built by a pure function (`introPrompt` in `lib/engine.ts`), which is unit-tested without calling Claude.
- **Rules:** at most 60 words; no stock greetings, flattery, buzzwords, em dashes or emojis; written in the sender's preferred language (Spanish for most personas).
- **Routing:** with a two-step route, the message goes to the middle contact and asks for an introduction; otherwise it goes directly to the person.
- **Content:** when there is an offer, the message opens with it, stated briefly and without extra promises. Only the sender's real survey answers and job history are used, together with the recipient's own answer on what makes them reply (P25).
- The user can edit the draft, shorten it with "Make it shorter", and copy it.

### 6.7 Nova wildcards — Implemented

When Nova is configured, `lib/nova.ts` searches the Nova Recruiter platform:

1. Nova's search assistant turns the goal and the gaps into search criteria.
2. The criteria are cleaned up for Nova's format, and the search runs.
3. Up to 3 people with a Nova fit of at least 60% are kept, in Nova's order, excluding blacklisted profiles.
4. The temporary search is deleted afterwards, with its own 10-second limit.

How Nova people appear:

- Names are shortened to first name and last initial, like the dataset.
- They sit on the ring that matches **Nova's own fit percentage**, with no line from "You" (they are outside the user's network), a ringed planet and a "via Nova" badge. Their card says that Nova calculated the percentage separately.
- Claude writes one sentence on why each person could help, using **only** the facts Nova returned (job title, company, headline, city, years of experience, education). It does not reorder them. If Claude is unavailable, a plain sentence is written in code.

**Fallback.** Three built-in example profiles are shown, chosen by keywords in the goal, when Nova is not configured, fails, finds nobody above 60%, or takes longer than 8 seconds. A slow search keeps running and is stored, so the next identical request gets the live result. The example profiles have no percentage and sit on the outer edge. Demo bundles always use them.

**Sign-in.** `npm run nova:login` signs in once with OAuth (PKCE and dynamic client registration) and saves the tokens to `.env.local`, which is not committed. Expired tokens are renewed automatically.

The user can hide or show the wildcards with a toggle on the Universe screen.

### 6.8 Demo mode and response cache — Implemented

- **Demo mode** (the **Demo** button) loads prepared results for persona R001 (Marisol T., the default) or R076 (Sergio T.). These bundles are real output of the pipeline, frozen in `data/demo/`, so a presentation does not depend on any external service. `npm run build-demo -- <id>` regenerates one.
- **Response cache** (`lib/cache.ts`): each answer is stored under a fingerprint (SHA-256) of the request, in memory and in `data/cache/api/` (not committed). Identical requests running at the same time share one call. Adding `?fresh=1` forces a new answer.

### 6.9 Evidence engine — Partial

A stricter matching foundation exists alongside the application. It is not connected to it.

- `npm run import` loads the kit's CSV files into a SQLite database and seeds a **capability taxonomy**: 25 capabilities in `config/capabilities.yaml`, each with a definition and a list of industries where it is assumed to be common. These industry links are recorded as **hypotheses**, not facts.
- `npm run evidence` asks Claude to propose, for each person, which capabilities they have, each with a supporting quote from their profile.
- `lib/evidence/verify.ts` keeps a claim only if the quote appears **word for word** in the person's stored profile; only differences in spacing are tolerated. Quotes taken from a company description, rather than from the person, are capped at "weak".
- `npm run evidence:report` prints coverage, how many claims were verified or rejected, and token usage.
- `config/engine.yaml` defines scoring weights for a future ranking: capability overlap 0.45, evidence strength 0.30, seniority fit 0.15, distance bonus 0.10.

**Current state:** the pipeline is covered by tests (import, indexer, verifier, configuration), but the local index is **empty**. The report shows 0 of 200 people indexed and 89 of 89 industry hypotheses without evidence. None of this is used by `/api/matches`. Whether the pipeline was ever run in full **could not be verified**.

### 6.10 Visual design — Implemented

- An animated WebGL2 galaxy behind the Goal and Gaps screens, rendered in a background worker. A still image is shown while it loads, and kept on computers without fast graphics.
- Each person is the same planet everywhere: graph, list and message panel.
- Every screen was adjusted for 1280×720 and 125% browser zoom, with contrast raised for projectors (commit `d233ecc`, screenshots in `docs/screenshots/`).

---

## 7. Implementation Methodology

### Team and workflow

- **Tracks with owners.** Work was split into interface, relationships, AI engine and pitch tracks. Each feature was a GitHub issue with a description, a "done when" list, dependencies and the files involved.
- **One branch and one pull request per feature,** merged into `main` after review. At the snapshot date: 71 commits by four contributors, 23 merged pull requests, 17 closed and 17 open issues.
- **Shared types change carefully.** The shared type file (`lib/types.ts`) only gains optional fields, so one person's change does not break another's work.

### Engineering principles

- **Rules in code, language in the model.** Scoring, routes, offers and evidence checks are deterministic code. Claude is used where language matters: naming gaps, choosing from a shortlist, writing explanations and messages.
- **Validated AI output.** Every Claude answer must fit a Zod schema (structured outputs), so the application never parses free text by hand.
- **Built to be tested.** Prompt builders, data mappers, scoring helpers and layout geometry are pure functions. External services are replaced in tests by fakes: a fake Nova server, and a fake Claude stream that can pause halfway to prove that gaps arrive early.
- **A fallback for every dependency.** No API key: code order and profile summaries. Nova slow or down: example profiles. Presentation: frozen demo bundles.

### Quality checks

Each pull request was checked with `npm test`, `npm run typecheck`, `npm run lint` and, for larger changes, `npm run build`, plus a manual run in the browser. These checks are run by hand; there is no automated CI pipeline.

---

## 8. Challenges and Solutions

| Challenge | Solution |
|---|---|
| **Waiting time during a live demo.** Gaps took about 4 seconds, and every rehearsal repeated the same AI calls. | A response cache keyed by the request (`lib/cache.ts`), and streaming of gaps so the first one is ready sooner. |
| **Streaming a structured answer.** A structured answer arrives as a single JSON document, which normally can only be read when complete. | A small parser (`lib/gap-stream.ts`) tracks text and brackets, and extracts each finished gap from the partial document. Each gap is validated before it is sent. |
| **Signing in to Nova.** A fixed token was rejected; Nova accepts only tokens from its own OAuth sign-in. | A sign-in script with PKCE and dynamic client registration. Nova also issues a client secret, which the token exchange and renewal both send. Tokens renew automatically on expiry. |
| **Nova keeps replies open.** Reading a whole reply waited until the time limit. | The client reads Nova's event stream one event at a time and stops at the matching reply (`lib/nova-mcp.ts`). |
| **Nova is slow and sometimes unavailable.** Searches took 20–35 seconds in testing, and on 12 December 2026 the staging server returned errors (HTTP 503) after about 30 seconds. | The application waits 8 seconds, then shows example profiles. The search continues in the background and is stored for the next request. |
| **Over-narrow Nova searches.** For a goal naming two small target companies, Nova's assistant made them a hard filter and found nobody. | Detected in testing; the application falls back to example profiles. A retry with relaxed filters was prototyped but not adopted. |
| **A demo persona with a small network.** Persona R001 has only 2 contacts, so few of her matches have a route. | A second demo persona with a richer network (R076). |
| **Server-only code in the browser bundle.** Route labels imported a module that reads files, which broke the build. | The labels moved to a browser-safe module, `lib/hop-label.ts` (commits `e421a46`, `7c79e09`). |
| **Two kinds of percentage.** The dataset's match strength is relative within each lens; Nova's fit is Nova's own measure. | Nova people keep Nova's fit, which is the more cautious number, and each person's card says which kind their percentage is. A shared scale remains open (§10). |
| **Keeping the AI honest.** | Word-for-word quote verification, prompts that forbid invented facts, and offers from a fixed table instead of generated text. |

---

## 9. Results and Achievements

### Delivered

- **A working end-to-end application**: Goal → Gaps → Universe → Introduction, live with a Claude API key, or fully offline in demo mode.
- **A live integration with Nova Recruiter**, including OAuth sign-in. On 12 December 2026 a live search returned Nova profiles from outside the dataset (for example, an architect in Sevilla with an 82% Nova fit), and an introduction was drafted for one of them. Later the same day, Nova's staging server returned errors, and the application fell back to example profiles as designed.
- **Data:** all 200 kit profiles enriched by Claude (`data/profiles.json`), and two demo bundles produced by the real pipeline. In the R076 bundle, 7 of 10 matches have a route through the network.
- **Tests:** 149 tests in 16 files, all passing. They cover the cache, configuration, demo bundles, voice input, gap streaming, the offer table, graph layout, hidden ties, data import, evidence indexing and verification, message prompts, Nova (example profiles and the live client against a fake server), and dormant-contact detection.

### Measured during development

These figures come from single runs on one development machine with the live API. They are indicative, not benchmarks.

| Measurement | Result |
|---|---|
| Gaps, first request vs repeated request (cache) | 3.97 s vs about 0.017 s |
| Gaps with streaming | First gap at 2.3 s, all four by 4.0 s (before: all at about 4.4 s) |

### Not available or could not be verified

- **User and business outcomes:** there are no usage figures, reply rates or user feedback in the repository.
- **Match quality:** no evaluation has been run. A comparison of 20 personas against a same-sector baseline is planned (issue #23).
- **User research:** interviews are planned (issue #24) and not done.
- **Deployment:** no deployment configuration exists, and no public deployment could be verified.

---

## 10. Future Improvements

The items below are **Planned**. None of them is implemented at the snapshot date. They come from open GitHub issues and from limitations found in the code.

### Product rules and data

1. **Apply `opt_in` in the application.** Read people from the database, or filter the JSON, so that only people who opted in can be recommended, as the project's privacy rule requires.
2. **Connect the evidence engine to matching.** Run `npm run evidence` and use verified capabilities and the weights in `config/engine.yaml` in `lib/match.ts`, so that recommendations rest on verified quotes rather than keyword overlap.
3. **A shared match scale,** so that the dataset's percentages and Nova's fit can be compared directly.
4. **Better retrieval:** semantic search (embeddings) over the problems each person has solved, in addition to keywords.
5. **Recruiter detection:** the current rule is a pattern on job titles and finds 7 of the 8 recruiters in the kit.

### Interface (backend already in place)

6. Show gaps one by one as they stream in (issue #18).
7. A persona switcher in demo mode (issue #19).
8. The "Reconnect first" flow for dormant contacts (issue #9).
9. Let the user edit or add a gap before exploring (issue #21).
10. Loading states that tell the story (issue #16), and an animated graph entrance (issue #13).

### Robustness and operations

11. **Nova:** relax over-narrow company filters when a search finds nobody, and detect an outage sooner than the 30-second error.
12. **Continuous integration:** run tests, type checks, lint and build automatically on each pull request.
13. **Update the README,** which still describes Nova as mocked, gaps as not streamed, and routes as "warm / lukewarm / cool".

### Evaluation and pitch

14. Match-quality evaluation (issue #23) and a statistics script for the pitch (issue #22).
15. User interviews (#24), pitch deck (#25), demo script and backup video (#26), final README and submission text (#27).

---

## Appendix A: Glossary

| Term | Meaning |
|---|---|
| **Gap** | Something between the user's goal and their current position: a person, knowledge, visibility, access or a skill. |
| **Lens** | One way of searching for relevant people: other industries, been there, or unusual paths. |
| **Wildcard** | A person from outside the dataset, found through Nova. |
| **Warm path** | A route to someone through people the user already knows, rated strong, medium or weak. |
| **Hidden tie** | A former-colleague link inferred from overlapping job history. |
| **Door** | A contact who works or worked at a company the user wants to reach. |
| **Give-back** | What the user can offer a person, decided from both people's survey answers. |
| **Persona** | One of the 200 people in the kit, used as "you" in the demo. |
| **Structured output** | A Claude answer forced into a fixed format (a schema), so the code can rely on its shape. |
| **Streaming** | Sending parts of an answer as soon as they are ready, instead of all at the end. |
| **MCP** | Model Context Protocol, an open standard for connecting applications to external tools; used here to reach Nova. |
| **OAuth / PKCE** | A standard sign-in flow that issues access tokens without sharing a password; PKCE protects the exchange. |
| **Evidence** | A verbatim quote from a person's profile that supports a capability claim. |

## Appendix B: Running the project

```bash
npm install
cp .env.example .env.local   # then add ANTHROPIC_API_KEY (and NOVA_* values for live Nova)
npm run dev                  # http://localhost:3000
```

Without an API key, the **Demo** button runs the full flow from the prepared bundles. Other commands:

```bash
npm test             # test suite
npm run typecheck    # type checks
npm run lint         # lint
npm run build        # production build
npm run nova:login   # one-time Nova sign-in
```
