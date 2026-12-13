# Talent Universe: Business Analysis

> Business foundation for a 5-minute product pitch. Companion to [DOCUMENTATION.md](DOCUMENTATION.md), which describes what the product does.
> Snapshot: repository `main` at `57d9276`, 12 December 2026.
> **Updated after the board review** ([founder/board.md](founder/board.md)): the recommended first customer is now **outplacement providers** (§2, §5), the only segment with a sourced budget. Associations and alumni networks move to second. [PITCH_DECK.pptx](PITCH_DECK.pptx) and [PITCH_SCRIPT.md](PITCH_SCRIPT.md) follow this order.

## How to read this document

Every claim carries one of these labels.

| Label | Meaning | Safe to state in a pitch? |
|---|---|---|
| **[Repo]** | Verified in this repository: code, data or tests. | Yes |
| **[Source]** | Taken from an external source, listed in §10. Mostly vendor pages or secondary articles; check before quoting. | With attribution |
| **[Kit signal]** | Counted from the hackathon survey kit (200 people). The kit itself says the answers are **simulated** from real, anonymised career paths, and that it is "a starting point for discovering problems, not a validation". | Only as "in the hackathon dataset", never as market evidence |
| **[Hypothesis]** | Our reasoning. Not yet tested. | As a hypothesis to be tested |
| **[Recommendation]** | A proposed decision or action. | n/a |

**What this document does not contain:** market size estimates, customer numbers, revenue projections or traction. None exist for this project, and none have been invented. Items that need external validation are listed in §9.

---

## Executive summary

- **The problem:** professionals who want to change jobs, sectors or grow a business look for help in the wrong places. They also miss routes through people they already know, and their messages to strangers sound like everyone else's. **[Hypothesis]**, consistent with the kit signals in §1.
- **The product:** Talent Universe turns a goal into concrete gaps, finds people who solved the same problem (often in another industry), shows a route through the user's own network, and drafts a short message that opens with something the user can offer. It also adds outside profiles from Nova. **[Repo]**
- **The key insight from the build:** the product is only as good as the relationship network behind it. A single user arriving alone brings no network. **[Repo]** (without a persona, "You" is an anonymous user with no network). The product therefore works best inside an organisation that already has members, consent and relationship data. **[Hypothesis]**
- **The recommended business direction:** sell first to **outplacement providers**, as an add-on paid **per departing employee**. Employers already pay outplacement this way **[Source]**, and providers hold CVs and job histories, the data behind the former-colleague routes **[Repo]**. The candidate uses it for free. Associations, alumni networks and platform licensing come second, after one pilot. **[Recommendation]**
- **The main risk:** none of this has been tested with real people. In the simulated kit, half of respondents would not pay at all. **[Kit signal]** Customer and commercial validation (§8) come before anything else.

---

## 1. Problem

### What problem the product solves

People who need help reaching a professional goal face three connected problems. **[Hypothesis]**

1. **They don't know whom to ask.** The most useful person may have solved the same problem in a different industry, and is invisible to a search by job title.
2. **They don't see the routes they already have.** A former colleague or a dormant contact could make the introduction, but nothing points it out.
3. **Their outreach doesn't get answered.** Cold messages ask without offering anything, and increasingly look machine-written.

### Why it matters: signals from the hackathon dataset

All figures below are **[Kit signal]**: simulated answers from 200 people in Spain. They show what to test, not what is true.

| Signal | Count | Relevance |
|---|---|---|
| Employed and looking for a change, or looking for work | 76 / 200 | Core user situation. |
| Networking goal: change jobs / change sector | 80 / 200 · 39 / 200 | The product's main use case. |
| Satisfaction with their own network: 1 or 2 out of 5 | 100 / 200 | The current situation is not working. |
| Comfort with networking: 1 or 2 out of 5 | 63 / 200 | A drafted, low-pressure first message has value. |
| **Most useful channel: former colleagues** | 63 / 200, first of 13 channels (LinkedIn: 20 / 200) | Supports the hidden-ties feature (former colleagues inferred from job history). |
| Receive messages that look AI-written: sometimes, often or almost all | 171 / 200 | Generic AI outreach is a growing problem; supports "give before you ask". |
| Use AI to look for work or write to people, at least once | 165 / 200 | Users are already open to AI help. |
| Median hours a month spent on networking | 4 | Low time budget: the tool must be quick. |
| Median useful new connections in the last 3 months | 3 | Low yield from current effort. |

### Consequences of not solving it

These are **[Hypothesis]**. No source in this project measures them.

- **For individuals:** slower job or sector changes, more time spent for few useful contacts, and unanswered messages.
- **For outplacement providers:** coaching alone may not open doors, and the provider has little to show the employer for what its programme delivered.
- **For organisations that run communities:** members leave because the network gives them little; the community's main asset, who knows whom, goes unused.

---

## 2. Target users and customers

### Who experiences the problem

| Group | Evidence |
|---|---|
| Employees considering a job or sector change | [Kit signal] 69 / 200 employed and looking for a change; 39 / 200 want to change sector |
| Freelancers and founders looking for clients or partners | [Kit signal] 41 / 200 freelance, 14 / 200 founders; 55 / 200 want clients |
| People seeking a mentor or insider knowledge | [Kit signal] 62 / 200 want a mentor; 41 / 200 want interview preparation from an insider |

### User, buyer and payer

| Role | Who | Basis |
|---|---|---|
| **User** | An individual professional with a goal, typically a career change. | [Repo] The product's whole flow is built around one person's goal and network. |
| **Possible payer: the individual** | A minority, at low prices. | [Kit signal] 100 / 200 would not pay; 40 / 200 up to €10 a month; 35 / 200 €10–30; 6 / 200 over €30; 19 / 200 only if their employer pays. |
| **Possible payer: an organisation** | An outplacement provider (paid by the employer), or an organisation that owns a professional community. | [Hypothesis] See below. |

### Primary customer segment (recommended)

**[Recommendation] Outplacement and career-transition providers.** Three roles, one money flow:

| Role | Who | Pays |
|---|---|---|
| **Funds it** | The employer letting people go | The outplacement provider, per departing employee, as it already does **[Source]** |
| **Our customer: buys it** | The outplacement provider | Us, a fee per candidate, out of the per-employee fee it already charges **[Hypothesis]** |
| **Uses it** | The candidate | Nothing |

In the kit, 100 / 200 would not pay for a tool like this themselves, and 19 / 200 would use it only if their employer paid (P18). **[Kit signal]**

Why this segment first:

1. **A budget already exists, in the right unit.** Employers buy outplacement for departing staff, usually priced per employee. **[Source]** No other segment in this analysis has a sourced budget.
2. **They hold the data the product can start from.** Providers and employers hold CVs and job histories. The product infers former colleagues from overlapping job histories. **[Repo]** That may cut the need for a who-knows-whom survey. **[Hypothesis]**
3. **Their outcome is concrete.** A provider has to show the employer results; "introductions made and answered" is a measurable one. **[Hypothesis]** Reply tracking is not built yet. **[Repo]**
4. **Consent has a natural moment.** Candidates enrol in a programme, where the provider can ask for opt-in. **[Hypothesis]** The app does not enforce `opt_in` yet. **[Repo]**
5. **It avoids the weak consumer willingness to pay.** **[Kit signal]**

The caveat: former-colleague routes need both people's job histories in the data. A provider's candidate pool may be too small for good routes on its own. **[Hypothesis]** Test this in the first interviews (§8).

**Second segment: organisations that own a professional community.** Professional associations (in Spain, *colegios profesionales*), university alumni networks and communities can collect profiles and relationship data from their members once, with consent. **[Hypothesis]** Universities already buy alumni mentoring platforms such as PeopleGrove and Graduway. **[Source]** These buyers' pain and budget are not researched, and sales cycles may be long. **[Hypothesis]** Approach them after one outplacement pilot.

Not recommended as the first segment: **individual consumer subscriptions**. These face weak willingness to pay, a cold start (no network on day one), and direct competition with LinkedIn. **[Hypothesis]**

---

## 3. Value proposition

### What the product provides

| For the candidate (user) | For the outplacement provider (customer) |
|---|---|
| Concrete gaps instead of vague advice **[Repo]** | Warm introductions for every candidate, added to the programme it already sells **[Hypothesis]** |
| People who solved the same problem, including in other industries **[Repo]** | A result it can report to the employer: introductions made and answered (reply tracking not built) **[Hypothesis]** |
| A route through people they already know, including former colleagues inferred from job history **[Repo]** | Outside profiles through Nova when the internal network has no one suitable **[Repo]** |
| A short, specific message that opens with a genuine offer, not a generic ask **[Repo]** | |

### What makes it different

| Differentiator | What is behind it |
|---|---|
| **Cross-industry by design** | A dedicated lens scores only people from other sectors, and down-weights near-identical job titles. **[Repo]** |
| **Give before you ask** | What the user can offer is matched, in code, against what the other person wants, and leads the message. When nothing genuinely fits, nothing is offered. **[Repo]** |
| **Hidden ties** | Former colleagues are inferred from overlapping job history even when they aren't recorded as contacts. **[Repo]** In the kit, former colleagues are the most useful channel. **[Kit signal]** |
| **AI that writes but doesn't rank** | Scores and distances are computed in code; Claude chooses from a shortlist and writes the text; prompts forbid invented facts. **[Repo]** This is a credible answer to distrust of AI-written outreach. **[Hypothesis]** |
| **Inside and outside the network** | Combines the member network with live profiles from Nova Recruiter. **[Repo]** |

### Why customers would choose it

**[Hypothesis]**, to be tested in §8:

- Candidates get a specific next step (whom to ask, through whom, with what message) rather than a directory to browse.
- The provider adds something coaching alone doesn't give, at the per-employee unit it already sells. A community could show members concrete value from the network they joined.
- The approach of honest, give-first messages may get more replies than generic outreach. **This has not been measured.**

---

## 4. Market opportunity

### Relevant segments

| Segment | What buyers already pay for | Evidence |
|---|---|---|
| **Outplacement / career transition** | Coaching, job-search help and network development for departing employees, paid by the employer, usually per employee. | **[Source]** ADP, Gusto, SHRM articles. |
| **University alumni and mentoring** | Platforms that connect students and alumni for mentoring and careers. | **[Source]** PeopleGrove and Gravyty (Graduway) vendor pages; their institution counts are self-reported. |
| **Professional associations and communities** | Not researched. | **Requires external validation.** |
| **Recruiting platforms (partnership)** | Nova Recruiter sells employer-side sourcing and outreach on credits. | **[Source]** Nova's own pages. |

### Market size

**Not established.** The only figure found is a dated projection for the outplacement market, about $2.37 billion (US) by 2025 from 2018 data, quoted second-hand by one source. **[Source, stale]** It should **not** be used in a pitch without a current, primary source. Sizing the Spanish association and alumni segments **requires external research**.

### Existing alternatives and competitors

| Alternative | What it does | Relation to Talent Universe |
|---|---|---|
| **LinkedIn** | The default network. Since 2014, "How You're Connected" shows paths to second-degree connections and how a mutual contact knows the person. **[Source]** Premium Career costs about $29.99–$39.99 a month; sources disagree. **[Source]** | The main alternative for individuals. Its paths cover only contacts recorded on LinkedIn, and its default introduction requests are criticised as impersonal. **[Source]** Whether it offers cross-industry problem matching or give-first messages was **not verified**. |
| **Relationship-intelligence tools** (Affinity, The Swarm, Metal and others) | Map a team's combined network to find warm paths, mainly for sales and venture capital. **[Source]** | Same core mechanic (warm paths), different buyer: revenue and fundraising teams, not career changers. Shows the mechanic has paying B2B demand. **[Hypothesis]** |
| **AI networking apps** (e.g. Lunchclub) | AI-matched one-to-one introductions. Raised $4M from a16z in 2019. **[Source]** A competitor's page reports the app unmaintained since 2022 and the company pivoted (weak evidence, not verified). **[Source]** | A cautionary case for consumer AI networking: matching alone may not sustain a business. **[Hypothesis]** |
| **Alumni / mentoring platforms** (PeopleGrove, Graduway) | Mentoring and networking inside a university community. **[Source]** | Same buyer type as our second segment; possible competitor, or a partner to integrate with. |
| **Outplacement providers** | Human coaching for career transitions. **[Source]** | Our recommended first customer, not a competitor: we add warm introductions to their programme. |
| **General AI assistants** | People already use AI to write messages. **[Kit signal]** 165 / 200 have tried it. | The baseline the message feature must beat; it lacks the network and the offer matching. |
| **Nova Recruiter** | Employer-side AI sourcing and outreach over a large profile database; Madrid-linked; credit-based pricing. **[Source]** | Already integrated as a data source **[Repo]**; a possible partner or channel. |

### Opportunities

- **An existing per-employee budget.** [Source] Employers already pay outplacement providers per departing employee; an add-on can be priced in the same unit. [Hypothesis]
- **Communities with unused network data.** [Hypothesis] Associations and alumni networks hold member data that rarely turns into introductions.
- **Trust as a feature.** [Hypothesis] As AI-written outreach spreads (171 / 200 notice it, **[Kit signal]**), "honest, specific, give-first" can be a selling point.
- **Nova partnership.** [Hypothesis] Nova reports acquiring Revenue Squared, a Spanish community of B2B sales professionals. **[Source]** A community owned by our data partner is a natural pilot candidate.

### Limitations

- The product needs structured relationship data, which most organisations do not have in this form today. **[Hypothesis]**
- Introductions depend on third parties (the middle contact and the recipient) acting; the product cannot guarantee that. **[Hypothesis]**
- All demand signals so far are simulated. **[Kit signal]**

---

## 5. Business model

All options are **[Hypothesis]**. No pricing has been tested, and no revenue figures are projected here.

| Option | Who pays | Revenue stream | Key assumptions | Assessment |
|---|---|---|---|---|
| **A. Organisation licence** (second, after a pilot) | University career service, bootcamp, association, alumni network, community | Annual licence, priced per active member or by community size | Organisations see member engagement as worth paying for; they can collect relationship data and opt-in from members. | Fits how the product works (needs a network and consent). Buyer pain and budget not researched; longer sales cycles. |
| **B. Outplacement add-on** (recommended first) | Employer, through an outplacement provider | Per departing employee, alongside existing outplacement fees | Providers will add a tool to their programmes; the employer's job-history data can seed hidden ties. | Matches an existing per-employee payment habit **[Source]**. Needs a provider partner. |
| **C. Platform partnership / licensing** | A talent or recruiting platform (e.g. Nova) | Licence or revenue share for the warm-path and give-first-message engine | The partner sees value in warm introductions for its users. | Fast distribution if a partner agrees; dependence on one partner. |
| **D. Individual freemium** | The individual | Free core, paid tier for more searches and messages | Enough individuals pay. **[Kit signal]** 81 / 200 say yes, mostly ≤ €30 a month; 100 / 200 say no. | Weak signal, cold-start problem, competes with LinkedIn. Not recommended first. |
| **E. Internal mobility** | An employer, for its own staff | Licence for moving people between teams inside the company | Companies want to keep people who would otherwise leave; their HR data can seed hidden ties. | Same engine, pointed inward. Buyer pain and budget not researched. |

**Recommended order: B, then A, then C.** E and D are later options: individuals as freemium, not as the main business (P18: 81 / 200 would pay themselves, 40 of them at most €10 a month). This replaces the earlier A-first recommendation, following the board review ([founder/board.md](founder/board.md)): B is the only option with a sourced payment habit, and it starts from data the buyer already holds. **[Recommendation]**

**Unknown and must be measured before any pricing:** the cost of one full run (Claude calls per search, Nova usage). It has not been measured. **[Repo]**

---

## 6. Competitive positioning

### Positioning statement (draft)

**[Recommendation]** *For outplacement providers whose candidates need a way back into work, Talent Universe turns each candidate's history into specific, honest introductions: who already solved their problem, who can introduce them, and what they can offer first. Unlike LinkedIn's connection paths, it looks across industries, finds former colleagues they forgot, and writes messages that give before they ask.*

### Advantages

| Advantage | Strength of evidence |
|---|---|
| Cross-industry matching built into the scoring | [Repo] implemented; [Hypothesis] that it produces better matches. Not evaluated (issue #23). |
| Give-first messages from a fixed, honest offer table | [Repo] implemented; reply-rate effect **not measured**. |
| Former-colleague inference | [Repo] implemented; [Kit signal] former colleagues are the top channel. |
| Explainable results (strength computed in code, reasons shown) | [Repo] implemented. |
| Working integration with Nova Recruiter | [Repo] implemented and run live once; Nova staging was later unavailable. |

### Limitations

| Limitation | Basis |
|---|---|
| Match quality unproven; matching is keyword overlap, not semantic search | [Repo] |
| Privacy rule (`opt_in`) not yet enforced in the application | [Repo] |
| The verified-evidence engine is built but not connected | [Repo] |
| No real users, no deployment, no usage data | [Repo] |
| Depends on structured relationship data that customers may not have | [Hypothesis] |
| LinkedIn owns the default network and user habit | [Hypothesis] |

---

## 7. Business risks

| Risk | Type | Likelihood (our judgement) | Mitigation |
|---|---|---|---|
| Organisations lack relationship data in a usable form | Technical / adoption | High | Start with data they do have (job histories → hidden ties); add "name 5 people you know" at onboarding; pilot with one outplacement provider. |
| Personal data and relationship data under GDPR (Spain / EU) | Legal | High if unaddressed | Enforce `opt_in` in the app before any pilot; data processing agreement with the customer; legal review. **Requires external validation.** |
| Matches are not good enough | Product | Unknown | Run the planned match-quality evaluation (#23); connect the verified-evidence engine; test with real users. |
| Introductions don't happen (middle contact or recipient ignores them) | Adoption | Unknown | Measure introduction and reply rates in the pilot; keep messages short and give-first; let users see who has opted in to helping. |
| Weak willingness to pay | Commercial | Medium–high for individuals **[Kit signal]** | Lead with the outplacement add-on (§5 B), where the employer already pays. |
| Dependence on Claude and Nova (cost, availability, terms) | Technical / commercial | Medium | Measure cost per run; keep fallbacks (already in place for Nova **[Repo]**); review provider terms. |
| LinkedIn or community platforms add similar features | Competitive | Medium | Focus on niches LinkedIn serves poorly (cross-industry, give-first, community-owned data); integrate with alumni and community platforms rather than replace them. |
| Long B2B sales cycles | Commercial | Medium | Paid pilot with one outplacement provider; a clear success metric agreed up front. |

---

## 8. Next steps

In priority order. Each action lists the question it answers. Success thresholds are for the team to agree before starting; none are set here.

### 1. Customer validation (first)

| Action | Question answered |
|---|---|
| Interview 5–10 real people changing jobs or sectors (issue #24), separately from the simulated kit | Is the problem real, and which part hurts most: whom to ask, how to reach them, or what to say? |
| Interview 3–5 outplacement providers, or HR leads who buy outplacement | What do they pay per employee, and what result do they report to the employer? What candidate data do they hold (CVs, job histories), and could they collect opt-in? Is one provider's candidate pool large enough for useful routes? |
| Then 1–2 conversations with an association or alumni office | Is there a member-value problem and a budget for the second segment? |
| Re-run the key kit questions with real respondents (satisfaction, channels, willingness to pay) | Do the kit signals hold with real people? |

### 2. Product validation

| Action | Question answered |
|---|---|
| Enforce `opt_in` in the application | Can we run a pilot that respects the privacy rule? |
| Run the match-quality evaluation (issue #23) | Are cross-industry matches actually better than same-sector ones? |
| Run a small pilot with real members and track introductions sent, accepted and answered | Do give-first messages get replies? |
| Measure the cost of one full run | Can any price cover the running cost? |

### 3. Commercial validation

| Action | Question answered |
|---|---|
| Propose a paid pilot to one outplacement provider | Will a provider commit candidates, data or money? |
| Test willingness to pay with a concrete offer (a fee per departing employee) | What will a provider pay, and who signs: the provider or the employer? |
| Explore a partnership with Nova | Is there interest in warm introductions as part of their platform? |

---

## 9. Requires external validation

Do not state these in a pitch as facts until checked:

- That the problem exists at the scale the kit suggests. All kit figures are simulated.
- Market size of any segment, in Spain or elsewhere.
- Willingness to pay of individuals and organisations, including whether outplacement providers would add a tool to their programmes, and at what price per employee.
- Whether target organisations hold, or can collect, relationship data and consent.
- Reply rates of give-first messages compared with generic outreach.
- Current LinkedIn features and prices (sources disagree on price).
- The status of Lunchclub (only a competitor's page reports it).
- Nova's figures (profile counts, response rates), all from Nova's own pages.
- GDPR requirements for storing relationship data.

---

## 10. Sources

External sources consulted, December 2026. Vendor pages are self-interested; secondary articles may be outdated.

**Problem and market context**
- [ADP: Outplacement firms, what they are and what they do](https://www.adp.com/resources/articles-and-insights/articles/o/outplacement-firms-what-are-they-and-what-do-they-do)
- [Gusto: How outplacement services can help with layoffs](https://gusto.com/blog/people-management/outplacement-services)
- [SHRM: Outplacement services no longer a secondary perk](https://www.shrm.org/in/topics-tools/news/benefits-compensation/outplacement-services-no-longer-secondary-perk)
- [Careerminds: outplacement pricing](https://www.careerminds.com/outplacement-services/pricing) (vendor)

**Competitors and alternatives**
- [LinkedIn blog: "How You're Connected" (2014)](https://blog.linkedin.com/2014/01/29/seeing-who-you-know-and-how-you-know-them-just-got-easier-with-linkedin)
- [The Muse: the default LinkedIn introduction feature to avoid](https://www.themuse.com/advice/the-default-linkedin-feature-you-need-to-avoid-and-the-templates-to-use-instead)
- [LinkedIn Premium pricing 2026 (Salesbread)](https://salesbread.com/how-much-does-linkedin-premium-cost/) and [Evaboot](https://evaboot.com/blog/linkedin-account-types) (third-party; prices conflict)
- [Affinity: CRM network mapping for warm introductions](https://www.affinity.co/blog/crm-network-mapping) (vendor)
- [Draftboard: best warm-intro platforms 2026](https://www.draftboard.com/blog/best-warm-intro-platforms-2026) (vendor)
- [Metal: tools to find warm introductions to investors](https://www.metal.so/guides/the-best-tools-to-find-warm-introductions-to-investors-in-2026/) (vendor)
- [Trend Hunter: The Swarm](https://www.trendhunter.com/trends/the-swarm1)
- [TechCrunch: Lunchclub raises $4M from a16z (2019)](https://techcrunch.com/2019/09/18/lunchclub-raises-4m-from-a16z-for-its-ai-warm-intro-service)
- [Articuler: Lunchclub alternatives](https://www.articuler.ai/zh-TW/resources/compare/lunchclub-alternatives/) (competitor page; source of the "unmaintained since 2022" claim)
- [Dealroom: Lunchclub](https://dealroom.co/companies/lunchclub/)
- [PeopleGrove vs Graduway](https://www.peoplegrove.com/peoplegrove-vs-graduway/) (vendor) and [Gravyty: Graduway](https://www.gravyty.com/graduway) (vendor)

**Nova**
- [Nova Recruiter](https://novatalent.com/nova-recruiter) and [Why Nova](https://novatalent.com/why-nova) (vendor)
- [About Nova](https://novatalent.com/team) (vendor; source of the Revenue Squared acquisition)
- [El Referente: Nova launches Nova Recruiter](https://elreferente.es/startups/nova-lanza-nova-recruiter-inteligencia-artificial-para-encontrar-al-mejor-talento-cualificado-del-mercado/)
- [Product Hunt: Nova Recruiter](https://producthunt.com/products/nova-recruiter)

**Repository sources**
- Product behaviour: `lib/` and `components/`, summarised in [DOCUMENTATION.md](DOCUMENTATION.md).
- Survey signals: `data/kit_hackathon_networking/json/respuestas.json` (200 rows), question texts in `cuestionario.json`, caveats in `LEEME.md`.
