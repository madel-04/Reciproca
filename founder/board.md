# Board summary: Talent Universe

The board's memos: [Offers lens](board/offers.md) · [Monopoly lens](board/monopoly.md) · [Product lens](board/product.md). The source brief is [board/brief.md](board/brief.md).

The three lenses summarise published frameworks. The board members are not the people those frameworks come from, and they do not speak for them.

> **Status update (12 December 2026):** since this review, the pitch materials ([PITCH_DECK.pptx](../PITCH_DECK.pptx), [PITCH_SCRIPT.md](../PITCH_SCRIPT.md), [PITCH_STRATEGY.md](../PITCH_STRATEGY.md), [BUSSINESS_ANALYSIS.md](../BUSSINESS_ANALYSIS.md)) lead with **outplacement providers** as the first customer. Mentions below of a pitch that leads with associations describe the materials as they were when the board met. The segment is chosen but **not yet validated**: no provider has been interviewed.

## The vote

**2 PASS, 1 FUND IF.** Average score **3.3 / 10**.

| Lens | Score | Vote | In one line |
|---|---|---|---|
| Offers | 3 | PASS | The user's flow works; the paying buyer has no offer, no proof and too much work to do. |
| Monopoly | 3 | PASS | Nothing stops a copy in six months; the data belongs to someone else; there is no distribution. |
| Product | 4 | FUND IF | A clear one-sentence product, but its core only works for people already in the dataset, and it stops before learning whether it worked. |

**Verdict: not a business yet. It is a well-built demo of a hypothesis.** The engineering is not the problem. The board passes because, today, **nobody outside the hackathon dataset can receive the core value**, **no buyer has been chosen or spoken to**, and **nothing has been measured that shows the product beats LinkedIn plus a general AI assistant**. That can change within one pilot, and the conditions below say how.

## The risks more than one member raised (these come first)

1. **The product depends on data the customer probably doesn't have.** *(All three lenses.)*
   - **What it needs:** routes, "What you can offer" and "Doors" all need relationship data and consent.
     - [Built, checked in `lib/engine.ts`] They only run when a dataset persona is attached.
     - [Not built] Importing a member list.
     - [Partial] `opt_in` exists but is not enforced.
     - [Hypothesis] Most organisations lack who-knows-whom data in this form.
   - **What a real new user sees today:** gaps, then cold matches to people with invented names who cannot be contacted, each marked "None yet, write directly".
2. **No proof that it works.** *(All three.)*
   - [Not built] The match-quality test (#23).
   - Not measured: reply rates, and replies against a plain control message.
   - The survey data is simulated, and Nova returned one confirmed live result. There is no basis for a guarantee or for "ten times better".
3. **The product never learns the outcome.** *(Product, Offers, Monopoly.)*
   - It stops at "Copy message". [Not built] Sending, reply tracking and an organisation report.
   - So the buyer's result is never measured, there is no reason for a user to come back, and the outcome data that could become a moat is never collected.
4. **No distribution, and the buyer has not been chosen.** *(Offers, Monopoly.)*
   - No interviews, no price, no letters of intent, no deployment.
   - Associations and alumni networks buy slowly and already have suppliers (PeopleGrove, Gravyty).
   - [Dataset, simulated] Individuals mostly will not pay.
5. **Easy to copy.** *(Monopoly, Product.)* Keyword shortlist + Claude choosing from it + a fixed offer table can be rebuilt in weeks. The one candidate for something proprietary, the verified-evidence engine, is [Partial] and empty.

## Where the members disagree

- **Is the product itself a reason to fund?**
  - **Product lens (FUND IF):** there is a clear, honest product inside, and it can be cut down and proven.
  - **Monopoly lens:** a clear product that anyone can copy is not a business.
  - **Offers lens:** the user is not the one who pays, so the user experience is not the question.
- **Which buyer?**
  - **Offers lens:** outplacement is the only segment with sourced evidence of a budget (employers already pay per departing employee).
  - **Monopoly lens:** the smallest market it could own is one Spanish community, such as Revenue Squared through Nova.
  - **The team's plan:** association licences. That is the buyer with the least evidence.
- **Is the Nova link an asset?**
  - **Monopoly lens:** a cheap door to a community, but licensing the engine to Nova would hand Nova all the leverage.
  - **Product lens:** cut Nova wildcards until there is a story for consent and cost.

## Assessment by dimension

| Dimension | Board view | Evidence | Assumption |
|---|---|---|---|
| Problem significance | Medium | [Dataset, simulated] 100/200 rate network satisfaction 1–2; former colleagues are the top channel (63) and LinkedIn is fourth (20); 171/200 notice AI-written messages | That real people feel this strongly enough to change behaviour or pay |
| Target customer clarity | Low | The user is clear; [Source] outplacement buyers pay per employee | The association/alumni buyer, its pain ("engagement") and its budget: no interviews |
| Product usefulness | Medium for dataset personas, low for anyone else | [Built] 4 screens, about 16 s end to end, 149 tests; routes and offers only with a persona | That matches are relevant (#23 not run) and that intros get sent and answered |
| Value proposition | Medium for the user, weak for the buyer | [Built] The give-first opener; routes rated in code | That give-first raises reply rates; the buyer's outcome is unmeasured |
| Market opportunity | Unknown | Only a stale US outplacement figure, flagged unusable | The size and growth of Spanish associations, alumni networks and outplacement |
| Competitive differentiation | Low to medium, unproven | [Source] No competitor on the team's list leads with give-first openers for job movers | That it beats LinkedIn plus a general AI assistant; that LinkedIn or PeopleGrove won't add it |
| Monetization potential | Low today | [Dataset, simulated] 100/200 won't pay personally; [Source] the outplacement payment habit | Every price, every model (A–D), and the cost per search, which is not measured |
| Technical feasibility | High for the demo, unproven for production | [Built] A working pipeline, a live Nova call, caching, tests | Member import, consent, reply tracking, cost at scale, GDPR compliance |
| Main business risks | High | See the risks above | — |
| Product-market fit | Not tested | None: no users, no pilot, no usage data | All of it |

## Strongest and weakest aspects

**Strongest**
- **A working, honest product core** [Built]:
  - gaps → people who solved it → a route through a contact → a give-first message;
  - route strength and offers computed in code, and the offer is left empty rather than invented;
  - fast enough to feel interactive.
- **The give-first message** is the one idea no listed competitor leads with. It answers a real complaint about generic AI outreach. The complaint is a simulated signal, and the effect is unmeasured.
- **Hidden former-colleague ties from job histories** [Built] use data that an employer or outplacement provider plausibly already holds.
- **Technical credibility for a small team:** structured streamed output, live MCP with OAuth, 149 tests.

**Weakest**
- The core value is limited to the 200 dataset personas: there is no import and no cold start.
- There is no chosen buyer, no interview, no price, and no measured cost per search.
- There is no outcome loop: nothing measures sends or replies, and nothing reports to the buyer.
- It has more features than proof: three lenses, the galaxy, voice, wildcards and an unwired evidence engine, with no match-quality test.
- The consent rule is not enforced, so the product cannot touch real personal data yet.

## What could make the business fail

1. Organisations cannot or will not supply consented relationship data, so the product falls back to employer ties that LinkedIn already shows.
2. Give-first messages don't raise reply rates over a plain message, so the one difference disappears.
3. The intermediary contact doesn't forward the intro. The product does not control that step.
4. The cost per search (Claude plus Nova) is higher than any price a buyer accepts.
5. LinkedIn, PeopleGrove or Nova adds a "what you can offer" line, or the team becomes a feature supplier to Nova on Nova's terms.
6. Long B2B sales cycles outlast a student team's runway.

## What must be validated before investing more

- [ ] **Buyer:** at least 3 interviews with one chosen buyer type (outplacement first) confirm the pain, the budget, who signs, and what outcome they would pay for.
- [ ] **Data:** that buyer can supply member data, with consent, in a form the product can use. Test whether job histories alone produce useful routes.
- [ ] **Match quality:** real people rate the top 3 against same-sector suggestions (#23), with the threshold agreed in advance.
- [ ] **Give-first effect:** the reply rate of give-first openers against a control message, from real sends.
- [ ] **Economics:** the measured cost of one full search, below a price that a buyer has actually accepted.
- [ ] **Demand signals:** replace the simulated dataset figures with real interviews (#24) before quoting any number.

## What to fix before presenting to investors or customers

- **Say what is simulated.** Every dataset figure should be framed as "in the hackathon's simulated dataset". The current pitch materials already do this; keep it.
- **Lead with the strongest buyer.** The deck and BUSSINESS_ANALYSIS lead with associations. The only sourced budget is outplacement. Either name outplacement first or explain why associations come first.
- **Show a non-dataset user.** Investors and customers will ask what a new member sees. Today the answer is "cold strangers". Have a cold-start path before a customer demo.
- **Enforce `opt_in`** before showing the product to anyone who owns real member data.
- **Cut the demo to one screen of value:** goal, gaps, 3 people with a route and an offer, the message. The galaxy and the extra lenses read as decoration until match quality is proven.
- **Have one measured number of your own** (cost per search, match-quality score or a reply rate) instead of only simulated ones.

## Every condition, merged (a checklist for the rest of the founder pack)

- [x] One buyer segment chosen; outplacement is strongest on current evidence (Offers). Chosen 12 December 2026; still to be tested by `/founder-consumer` and real interviews.
- [ ] At least 3 buyer interviews confirming the pain, the budget and who signs (Offers). `/founder-consumer`.
- [ ] A cold-start path that works for a user outside the dataset: either "add 5 people you know" or one community's import (Product).
- [ ] `opt_in` enforced in the app (Offers, Monopoly, Product).
- [ ] The product runs on data the buyer already holds (Offers, Monopoly).
- [ ] One named community signs a pilot and supplies consented relationship data (Monopoly).
- [ ] Match-quality test against same-sector suggestions, threshold set in advance (Product).
- [ ] In-app "Did you send it? Did they reply?" and reply rates from the pilot (Product, Offers).
- [ ] Measured reply-rate lift over a control message (Monopoly).
- [ ] Measured cost per search (Offers, Monopoly, Product). `/founder-cfo`.
- [ ] A price accepted by a buyer, covering cost per search, ideally with an outcome-based guarantee (Offers, Monopoly). `/founder-pricing`.
- [ ] Pilot outcome data stays with the business and cannot be copied (Monopoly).
- [ ] Product cut to one screen of value before new features (Product).
- [ ] Market sized for the chosen segment in Spain (Offers, Monopoly). `/founder-competitors`.

## The strongest version of this business the board can see

**This is different from the pitch.** The pitch sells a yearly licence to associations and alumni networks. The board sees the stronger version as an **add-on for outplacement providers**:
- **The data it starts from:** data the provider and the employer already hold (CVs and job histories). From that, the product finds each departing employee's forgotten former colleagues and the people who already made the same move.
- **What it does with it:** it hands each person three routes and a give-first message, then tracks whether the message was sent and answered.
- **How it is sold:** per departing employee, a payment habit that already exists, with a simple outcome the provider can show the employer ("introductions answered").
- **Why this version is stronger:**
  - it needs no who-knows-whom survey, so it works on data the buyer already has;
  - it replaces the weakest buyer with the one that has a budget;
  - it turns the missing outcome loop into the product's report.
- **Where a moat could come from:** a growing record of which offers get answers, for which kinds of moves.

All of this is a hypothesis to test, not evidence.

## Five actions that most increase the chance of a viable business

1. **Pick outplacement as the first buyer and interview at least 3 providers or HR leads this month.** Ask what they pay per employee, what outcome they report to the employer, and what data they hold.
2. **Make it work without the dataset.** Build a cold start from a CV or job history plus "add 5 people you know", and enforce `opt_in`. Until a stranger gets a real route and offer, there is nothing to sell.
3. **Close the loop and measure the one claim that matters.** Add "Did you send it? Did they reply?", and run a small test of give-first openers against a plain control message with real people.
4. **Run the match-quality test (#23) and measure the cost of one full search,** so there is one real number on quality and one on unit economics.
5. **Cut the product to one screen of value**: goal → gaps → 3 people with a route and an offer → message. Pause the galaxy, the extra lenses, voice, the wildcards and the evidence engine until actions 2–4 are done.

**Next in the founder pack:** `/founder-competitors` to test the copy risk against LinkedIn, PeopleGrove and the relationship-intelligence tools, or `/founder-consumer` to put the outplacement offer in front of simulated buyers before the real interviews.
