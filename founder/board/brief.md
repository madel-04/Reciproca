# Board brief: Talent Universe

You are evaluating an **existing, partly built software project**, not a hypothetical idea. Judge what has been built, and keep implemented features separate from proposed ones. Every fact below is labelled:

- **[Built]** implemented in the repository and observed working;
- **[Partial]** exists in code but is not connected or not enforced;
- **[Not built]** proposed only;
- **[Dataset]** a count from the hackathon dataset, whose survey answers are **simulated** (see "Data" below);
- **[Source]** an external public source the team found;
- **[Hypothesis]** the team's untested belief.

The project root is `C:/Users/maydv/Desktop/proyectos/talent_universe`. To check a detail, you may read `README.md`, `DOCUMENTATION.md`, `BUSSINESS_ANALYSIS.md` (the file name has that spelling) and `PITCH_STRATEGY.md` there. This brief is the primary source, and it carries no opinion of the business.

## The idea file

- **What it is:** a web app. You type a professional goal. It names the gaps in your network, finds people who already solved the same problem (often in other industries), shows a route to each through people you already know, and drafts a first message that opens with something you can offer.
- **Users:** professionals making a move: changing jobs or sector, or looking for clients or a mentor.
- **Intended paying customer [Hypothesis]:** organisations that own a professional community (professional associations, alumni networks, outplacement providers). Members use it free; the organisation pays. No potential customer has been interviewed.
- **Price:** not priced, not sold. There are no customers, no users, no revenue and no letters of intent.
- **Where:** online web app. Not deployed; it runs on a laptop.
- **Team and budget:** a small student team that built it for a hackathon ("Claude x Nova", networking challenge, Spain), 9–12 December 2026. No stated budget. The Claude API is paid per call.

## The problem as the team states it

People's most useful professional connections are often people they already know, or people who solved the same problem in another field, but they cannot see them or reach them well. Cold outreach is ignored, and AI-written messages all sound alike.

Signals from the dataset (200 professionals in Spain; **simulated answers**, and the kit itself warns teams to verify figures with real people before using them):

- [Dataset] Most useful channel: former colleagues 63/200, friends 22, fairs 22, LinkedIn 20 (fourth).
- [Dataset] Looking to change jobs, or unemployed and looking: 76/200. "Change job" as a goal: 80/200. Find a mentor: 62/200. Find clients: 55/200. Change sector: 39/200.
- [Dataset] Rate their network satisfaction 1–2 out of 5: 100/200. Rate their comfort with networking 1–2: 63/200.
- [Dataset] Receive messages that look AI-written: 171/200. Have used AI themselves: 165/200.
- [Dataset] Median networking time is 4 hours a month; median useful new connections in 3 months is 3.
- [Dataset] Would pay personally: No 100/200; up to €10/month 40; €10–30 35; over €30 6; "my employer should pay" 19.

## What has been built

**[Built]** Stack: Next.js 16, React 19, TypeScript, the Claude API (`claude-sonnet-5-5` in the app), a force-graph visualisation, 149 automated tests passing in 16 files. No CI and no deployment.

**[Built]** The user flow has four screens:

1. **Goal:** the user types a goal and "what I already have". Example chips load real dataset personas; one of them, Sergio (R076), has a real network of 8 relations.
2. **Gaps:** Claude returns 3–4 typed gaps (people, knowledge, visibility, access, skill) and one "You might be overlooking…" insight, which can name the user's own contacts. The output is structured and streamed: about 4 seconds uncached, the first gap at about 2.3 seconds. When a persona is attached, its real survey answers and job history go into the prompt.
3. **Universe:** a graph with the user at the centre, contacts on an inner ring, and matches placed further out in three colour-coded "lenses": *Other industries*, *Been there* and *Unusual paths*. The flow:
   - Code scores all 200 people by keyword overlap and shortlists 40 per lens.
   - Claude picks 5 from each shortlist and writes "why this person".
   - 3 per lens are shown. Match strength is relative to the best person in that lens.
   - Each card shows a **route** through the user's contacts, rated strong, medium or weak in code from the relationship data. Routes include former-colleague ties inferred from shared employers in job histories.
   - Each card shows **"What you can offer"**: a give-back offer chosen in code from a fixed table (for example "review their CV: they want to change jobs").
   - A "Doors into your target companies" box lists contacts who work or worked at the user's target companies.
   - The lenses together take about 10 seconds uncached.
4. **Message:** Claude drafts a short first message in the user's language that opens with the offer, in about 2 seconds. It has "Make it shorter" and "Copy message" buttons. The app does not send messages.

**[Built]** Nova integration. The app queries Nova Recruiter (an external recruiting platform's profile database) over MCP with OAuth for up to 3 "wildcard" people outside the dataset. It has an 8-second timeout and a fallback sample. It ran live once on 12 December 2026 with one confirmed real result. In a later test run, Nova timed out and the sample was shown.

**[Built]** Offline demo mode replays prepared results for two personas. All 200 profiles were enriched once by Claude, and the results are committed.

**[Partial]** A verified-evidence engine (verbatim-quote evidence index, capability taxonomy, deterministic scoring) is built and tested, but it is not wired into the app, and its index is empty.

**[Partial]** An `opt_in` consent field exists in the database schema, but the app does not enforce it. The app currently treats all 200 dataset people as findable.

**[Not built]**:
- user accounts and logins;
- importing an organisation's own member data;
- sending messages or tracking whether anyone replied;
- an admin view for an organisation;
- pricing and billing;
- a semantic (embedding) search;
- a persona switcher for the demo;
- a match-quality evaluation (issue #23);
- real user interviews (issue #24).

**Not measured:** the cost of one full search (Claude calls plus Nova usage), match quality, and reply rates.

## Data

The hackathon kit has:
- 200 profiles: real career paths, anonymised, with invented names and companies;
- 72 survey questions, with simulated answers per person;
- 415 relationship rows (who knows whom, closeness, trust);
- 788 job-history rows;
- 655 companies.

The app also uses the profiles after Claude enriched them. A real customer would need its own members' profiles, relationships and consent. Most organisations do not hold relationship data in this form [Hypothesis].

## Business model options (all [Hypothesis], none priced or tested)

- **A. Organisation licence** (the team's first choice): an association, alumni network or community pays a yearly licence by active members.
- **B. Outplacement add-on:** the employer pays per departing employee, through an outplacement provider. [Source] Employers already pay outplacement per employee (ADP, Gusto, SHRM articles).
- **C. Platform licensing:** a talent platform such as Nova licenses the warm-path and give-first engine.
- **D. Individual freemium:** not recommended first, because of weak willingness to pay and the cold-start problem.

The only market-size figure found is about $2.37B for US outplacement by 2025. It is projected from 2018 data, quoted second-hand, and flagged by the team as stale and not to be used. The Spanish association and alumni segments are not sized.

## Alternatives and competitors the team identified

- **LinkedIn:** the default network. Since 2014, "How You're Connected" shows paths to second-degree contacts. Premium Career costs about $30–40 a month.
- **Relationship-intelligence tools** (Affinity, The Swarm, Metal): warm-path mapping for sales and venture capital teams. This is the same mechanic sold to a different buyer.
- **AI networking apps** (Lunchclub): AI-matched introductions. Raised $4M in 2019. Reported unmaintained since 2022 (weak evidence).
- **Alumni and mentoring platforms** (PeopleGrove, Graduway/Gravyty): sold to universities. The same buyer type as the team's first segment.
- **Outplacement providers:** human coaching. A possible customer or channel.
- **General AI assistants:** people already use them to write messages.
- **Nova Recruiter:** employer-side AI sourcing, credit-based pricing. Already integrated. [Source] It reports acquiring Revenue Squared, a Spanish community of B2B sales professionals, which is a possible pilot community.

## Risks the team has already listed

- Organisations lack usable relationship data.
- GDPR and consent for personal and relationship data in the EU, with `opt_in` not yet enforced.
- Match quality is unproven.
- Introductions depend on third parties acting.
- Individuals are weakly willing to pay.
- Dependence on Claude and Nova (cost, availability, terms).
- LinkedIn or community platforms could copy the features.
- B2B sales cycles are long.

## The team's own next steps (proposed)

1. Customer validation: interviews with real people, and talks with 3–5 potential buying communities.
2. Product validation: test matches against same-sector suggestions, enforce opt-in, and measure the cost per search.
3. Commercial validation: one pilot community, measure reply rates, and test a price with a real offer.
