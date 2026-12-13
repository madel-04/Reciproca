# Talent Universe: 5-Minute Pitch Strategy

> Narrative, timing, demo plan and evidence for the 5-minute competition pitch.
> Companion documents:
> - [PITCH_DECK.pptx](PITCH_DECK.pptx): the five slides.
> - [PITCH_SCRIPT.md](PITCH_SCRIPT.md): the exact spoken words, identical to the deck's speaker notes.
> - [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md): demo preparation and fallback.
> - [BUSSINESS_ANALYSIS.md](BUSSINESS_ANALYSIS.md) and [founder/board.md](founder/board.md): the business case.
>
> Repository at `57d9276` (12 December 2026).

Evidence labels follow the business analysis:
- **[Repo]** verified in the repository;
- **[Source]** an external source;
- **[Kit signal]** counted in the hackathon dataset, whose survey answers are simulated;
- **[Hypothesis]**;
- **[Recommendation]**.

---

## 1. The central message

> **People don't lack a network. They can't see it.**
> Talent Universe shows you who already solved your problem, who can introduce you, and a first message that offers before it asks.

The **one phrase to remember** is **"Give before you ask."**
- It names the product's most distinctive feature.
- It is the closing line.
- The pitch follows it: the business is built on helping people move, before asking anyone to pay.

**The protagonist:** Sergio T. (persona R076 in the hackathon dataset), an audiovisual production manager in Madrid who wants to move into TV fiction.
- Every fact about him comes from his row in the dataset or from the app's real output for him. **[Repo]**
- He is a simulated persona, and the pitch says so: every figure is attributed to "the hackathon's dataset".

**Who pays, in one line:** the **employer** funds it, the **outplacement provider** buys it (our first buyer), the **candidate** uses it free. Slide 4 draws this as one money flow: Employer → (€ per employee) → Outplacement provider → (€ per candidate) → Us. Below it: the **next buyers** (university career services, bootcamps, internal mobility, maybe Nova) and **individuals on freemium**. **[Recommendation]**
- Employers already pay outplacement providers per departing employee. **[Source]**
- The provider paying us per candidate is our hypothesis. **[Hypothesis]**
- Individuals mostly won't pay themselves: 100 / 200 say no in the kit (P18). **[Kit signal]**
- They hold CVs and job histories, the data behind the former-colleague routes. **[Repo]**
- This follows the board review in [founder/board.md](founder/board.md) and BUSSINESS_ANALYSIS §2.
- It is still a hypothesis: nothing is priced or sold.

**What the judges reward, and how the pitch answers it:**

| Criterion | How the pitch answers it |
|---|---|
| **MVP (50%):** works live, technical depth, good use of Claude, real use of the data | A live run of Sergio's real data: survey answers, relationships, job histories. Claude writes the gaps, the picks and the messages, while code computes the scores, routes and offers. Nova search runs live. |
| **Business (25%):** problem, user, who pays and why, why now | Slides 1, 2 and 4: who pays (outplacement, per employee), why (an existing budget), why now (AI-written outreach everywhere; the same AI, used honestly, writes something specific in seconds). |
| **Pitch (25%):** story, a live demo (not a video), on time | One protagonist from start to finish, a live demo, about 4:09 of narration in a 5:00 slot. |

---

## 2. Time budget

| # | Slide | Clock | Length | Job of the section |
|---|---|---|---|---|
| 1 | **Problem** | 0:00–0:40 | 0:40 | The insight and one piece of evidence: former colleagues are the most useful channel. |
| 2 | **User** | 0:40–1:30 | 0:50 | One person, one dead end ("zero"), one route he couldn't see. Then who else has the same need: freelancers, founders, mentees, sector-switchers, people who hire, and the helpers. |
| 3 | **Product + live demo** | 1:30–3:05 | 1:35 | A 10 s set-up, then about 80 s of live demo, then one line on trust. |
| 4 | **Business** | 3:05–4:15 | 1:10 | Who pays, as one money flow: the employer funds it, the outplacement provider buys it, the candidate uses it free. Then the next buyers, freemium for individuals, edge, why now, and honesty that it's untested. |
| 5 | **Next steps** | 4:15–5:00 | 0:45 | A Gantt roadmap for 2027 (Validate, Build, Sell by quarter); the closing line. |

**Measured from the script:** about 4:42, counting the spoken words at 130 a minute plus about 12 s of demo clicks. That leaves about 18 seconds for pauses and any slow live loading. The per-slide word counts are in [PITCH_SCRIPT.md](PITCH_SCRIPT.md).

**Where the demo fits:** right after the one-sentence promise on slide 3. The demo proves that sentence with the protagonist the audience already knows from slide 2, so they watch his problem being solved.

---

## 3. The five-part narrative

The exact words are in [PITCH_SCRIPT.md](PITCH_SCRIPT.md). This section gives each part's goal and the evidence behind it.

### Part 1: Problem (0:00–0:40)

**Goal:** a universal experience (CVs into silence), then the insight: the door-opener is often someone you already know.

| Claim | Evidence |
|---|---|
| Former colleagues are the most useful channel; LinkedIn is fourth | [Kit signal] P6: 63 / 200; LinkedIn 20 / 200 |
| The image is a real network | [Repo] Sergio's Universe screen in the app |

### Part 2: User (0:40–1:30)

**Goal:** one person and one dead end, with the route he couldn't see. Then widen it: job-changers are only part of the picture, and every group needs the same thing (a goal, the people who already got there, a warm intro).

| Claim | Evidence |
|---|---|
| 80 / 200 want to change jobs | [Kit signal] P10 |
| Sergio's role and goal | [Repo] P2, P9, `data/profiles.json` (R076) |
| "Sent my CV and reel to series production companies: zero." | [Repo] Sergio's survey answer P13, translated |
| Joaquín, a contact of his, used to work at Panbarel | [Repo] Joaquín G. (R081), a direct contact; "Doors into your target companies" in the app |
| Freelancers looking for clients | [Kit signal] P1: 41 / 200 freelance; P10: 55 want to win clients |
| Founders | [Kit signal] P1: 14 founders; P10: 21 want a co-founder or partners, 29 suppliers or partners |
| People who want a mentor or to learn | [Kit signal] P10: 62 want a mentor, 62 want to learn from their sector. Juniors and students are where we expect them; only 2 / 200 are students |
| Switching sector, not just job | [Kit signal] P10: 39 |
| Meeting people in their city | [Kit signal] P10: 53 |
| People who hire (the recruiter side, where Nova sells) | [Kit signal] P23: 20 now + 12 within 6 months = 32; 38 more influence hiring |
| The helpers are the other half of the network | [Kit signal] P22: all 200 can mentor; 109 can introduce people from their network |

P10 goals are multi-choice, so these groups overlap: don't add them up.

### Part 3: Product, with the live demo (1:30–3:05)

**Goal:** prove the promise live, on real data, in under 90 seconds.

| Claim | Evidence |
|---|---|
| Gaps, three lenses, routes and give-first messages | [Repo] Implemented end to end (DOCUMENTATION §6) |
| Scores, routes and offers computed in code | [Repo] `lib/match.ts`, `lib/graph.ts`, `lib/give-back.ts`; `Match.score` is never set by Claude |
| Irene C. came into production from anthropology | [Repo] `data/profiles.json` (R077), career pivots |
| A route through Adrián L. | [Repo] App output: "You → Adrián L. → Irene C." |
| It checks Nova for people outside his network | [Repo] `lib/nova.ts`; one confirmed live run on 12 December 2026; a fallback sample when Nova is slow |

### Part 4: Business (3:05–4:15)

**Goal:** a believable first buyer with an existing budget, a clear difference, a reason for now, and honesty about what's unproven.

| Claim | Evidence |
|---|---|
| Employers pay outplacement providers per departing employee | [Source] ADP, Gusto, SHRM (BUSSINESS_ANALYSIS §10) |
| Outplacement providers as the first customer | [Recommendation] BUSSINESS_ANALYSIS §2 and §5 (option B); founder/board.md |
| The provider pays us a fee per candidate | [Hypothesis] No price tested |
| Next buyers: university career services, bootcamps, internal mobility, maybe Nova | [Hypothesis] None interviewed; BUSSINESS_ANALYSIS §5 options A, C and E |
| Individuals: freemium, not the whole business | [Kit signal] P18 (per month): 100 / 200 no; 40 up to €10; 35 €10–30; 6 over €30; 19 only if their employer pays |
| LinkedIn shows connection paths | [Source] LinkedIn "How You're Connected" (2014) |
| Cross-industry lens, forgotten colleagues, give-first messages | [Repo] `lib/match.ts`, `lib/hidden-ties.ts`, `lib/give-back.ts` |
| Why now: AI-written outreach | [Kit signal] P21: 171 / 200 |
| "In seconds" | [Repo] Measured locally: gaps in 3.8 s, an intro in about 2 s |

### Part 5: Next steps and closing (4:15–5:00)

**Goal:** a short, credible plan with one immediate priority, then a closing line that echoes the opening. Slide 5 shows it as a Gantt roadmap for 2027. The quarters are a plan, not a commitment: each step depends on what the interviews show.

| Workstream | Steps on the roadmap (2027) | Evidence of the gap |
|---|---|---|
| **Validate** | Interviews with outplacement providers and real job-changers (Q1, now); a first price test (Q1–Q2) | [Repo] All figures are simulated; issue #24. [Hypothesis] No price tested |
| **Build** | Work on anyone's own contacts, with consent (Q1–Q2); reply tracking (Q2–Q3) | [Repo] Routes need a dataset persona (`lib/engine.ts`); `opt_in` not enforced; reply tracking not built; match test #23 |
| **Sell** | One paid pilot with one provider (Q3); universities and bootcamps (Q3–Q4); freemium for individuals (Q4) | [Hypothesis] No customer yet |

---

## 4. Demo plan

**Live, with Sergio, rehearsed on the presenting laptop.** The app caches every answer in `data/cache/api/`, so after one rehearsal run the stage run replays exactly the rehearsed content, instantly. **[Repo]** The full click path, spoken lines and fallback are in [PITCH_SCRIPT.md](PITCH_SCRIPT.md) §3 and [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md).

| Step | Screen | What the judges should see |
|---|---|---|
| 1 | Goal → **Sergio T.** → **Find what I'm missing** | His real goal and network, sent to Claude |
| 2 | Gaps | Four specific gaps, and "You might be overlooking Joaquín G." |
| 3 | **Explore the universes** | His contacts around him, matches in three colours further out |
| 4 | **Irene C.** (blue, "Been there") | The route You → Adrián L. → Irene C., and "What you can offer" |
| 5 | **Draft intro** → **Make it shorter** → **Copy message** | A message to Adrián, in Spanish, that opens with Sergio's offer |

**Why live and not the Demo button:** the judges ask for a product that "works live" and "a live demo (not a video)". The **Demo** button replays prepared results for Marisol (R001) under a "Demo data" label. It stays as the fallback.

### Rules for the demo

- **Don't narrate the match percentages.** They are only on each person's card, and they are relative to the best person in each lens.
- **Don't point at the amber wildcard.** Call it "from Nova" only if its card shows a percentage; otherwise it is the built-in sample. **[Repo]**
- **If a step stalls for more than 15 seconds,** switch to the Demo button (Marisol). See DEMO_CHECKLIST.md.

---

## 5. Opening and closing

**Opening:** no company name, no "Hi, we're…". Start with a pause, then the shared experience: CVs sent into silence.

**Closing:** return to Sergio and land the phrase.

> Sergio didn't need a bigger network. He needed to see the one he had, and something to offer first. Give before you ask.

---

## 6. Current capabilities vs future ambitions

Say "today" only for the left column.

| Today (implemented) | Next (not built or not proven) |
|---|---|
| Gaps, three lenses, warm routes, hidden former-colleague ties, give-first messages | Proof that matches beat same-sector ones (#23) |
| Runs on the hackathon dataset, live, with caching | Works on anyone's own contacts and CV (cold start) |
| Live Nova search with fallback | Reliable Nova availability |
| Privacy rule designed (`opt_in` in the schema) | `opt_in` enforced in the application |
| Messages drafted and copied | Sending, and tracking whether people reply |
| Evidence engine built and tested | Evidence engine connected to matching |
| No users, customers, pricing or revenue | Provider interviews (#24), one paid pilot, a price test |

---

## 7. Claims to avoid

| Do not say | Why | Say instead |
|---|---|---|
| "Users love it" / "people get more replies" | No users, no reply data | "Measuring replies is our pilot's first metric." |
| Any market size or "$X billion opportunity" | None established; the only figure found is stale | "Employers already pay outplacement providers per departing employee." |
| "Outplacement providers want this" | No provider has been interviewed | "Our first customer, we believe, is outplacement providers. That's what we validate first." |
| "Half of professionals are unhappy with their network" | Simulated dataset, not the market | "In the hackathon's dataset of 200, …" |
| "Nova finds the best people" | Nova's own ranking; one live run | "It also checks Nova for people outside your network." |
| "Our AI is always accurate" / "never hallucinates" | Prompt rules are not proof | "Scores, routes and offers are computed in code; Claude reads, picks and writes." |
| "Privacy-first, only opted-in people" | Not enforced in the app yet | "Consent is in the data model; enforcing it is part of our next milestone." |
| "Customers / partners / pilots" | None exist | "Our next milestone is one paid pilot with one provider." |

---

## 8. Likely questions

| Question | Honest answer |
|---|---|
| Why outplacement and not individuals? | Employers already pay outplacement per departing employee. In the dataset, half would never pay personally, and a person alone brings no network. |
| Why not associations or alumni networks? | They are our second segment. We haven't found a sourced budget for them yet; outplacement has one. |
| Where does the data come from in real life? | Providers hold CVs and job histories; we infer former colleagues from overlapping jobs. Next, a candidate adds a few people they know, with consent. Today it runs on the hackathon dataset. |
| How do you know the matches are good? | We don't yet. Scoring is transparent and tested in code; a quality test against same-sector suggestions is next (#23). |
| Isn't this just LinkedIn? | LinkedIn shows who you're connected to. We find who solved your problem in other industries, infer former colleagues from job history, and draft a give-first message. Whether that wins is what the pilot measures. |
| What about privacy and GDPR? | The schema only treats opted-in people as searchable, but the app doesn't enforce it yet. That comes before any pilot, with a legal review. |
| What does it cost to run? | Not measured yet; one of the first product checks. |
| Who exactly pays you? | The outplacement provider, a fee per candidate. The employer already pays the provider per departing employee, so our fee sits inside a budget that exists. The candidate pays nothing. |
| What would you charge? | We haven't tested a price. The first interviews ask providers what they charge per employee and what share a tool could take. |
| Is the data real? | The kit's profiles are anonymised real career paths, with invented names and companies and simulated survey answers. Nova profiles are real people outside the dataset. |

---

## 9. Before the pitch: to-do

| Priority | Task | Owner |
|---|---|---|
| 1 | Rehearse three times to under 5:00, with the live demo and the fallback once (DEMO_CHECKLIST.md) | Presenter |
| 2 | Run Sergio's full path on the presenting laptop so the cache answers on stage | Presenter |
| 3 | If any real interview happens (#24), swap one dataset figure for a real quote | To assign |
| 4 | Record a backup video of the demo as a last resort (#26) | To assign |
