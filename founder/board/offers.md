# Offers lens
Score: 3/10 | Vote: PASS

The product does real work for the user. The offer to the buyer does not exist yet. This lens judges the buyer, and right now there is none: no buyer is chosen, interviewed, priced or shown proof.

## What is strong
- **The user's path is short and low-effort.** [Built] Goal, then gaps, then matches with a route, then a drafted message, in roughly 16 seconds uncached across the three Claude steps. The app finds the gaps, the people, a way to reach each one and the first message. That covers most of the friction a job-changer hits before they send anything.
- **"What you can offer" sets it apart from a commodity.** [Built] Opening with something the sender can give answers a real complaint: 171/200 receive messages that look AI-written [Dataset, simulated, weak]. A general AI assistant does not do this by default.
- **One buyer segment already pays for this kind of outcome.** [Source] Employers pay outplacement providers per departing employee. That is the only buyer in the brief with evidence of both pain and budget.
- **Hidden ties come from job histories.** [Built] Former-colleague routes inferred from shared employers use data an employer or outplacement provider plausibly holds. That eases the data-effort problem below, but only partly.

## What would kill it (the top 3, most dangerous first)
1. **Too much effort for the buyer.** Here the buyer is the organisation, not the member. It must supply member profiles, relationship data and opt-in consent. Most do not hold relationship data in this form [Hypothesis]. Importing it is [Not built], and `opt_in` is [Partial] and not enforced. On the value equation, effort is close to the worst score: the buyer has to do the hard part before seeing any value. Without relationship data, the product falls back to job-history ties alone.
2. **No proof, so perceived likelihood is near zero.** Match quality has not been evaluated [Not built, issue #23]. Reply rates have not been measured. The survey data is simulated, and Nova returned one confirmed live result [Built]. There is nothing behind a claim like "your members get introductions", so no guarantee can be offered. This lens finds most offers fail here, and this one has no evidence at all on likelihood.
3. **The market is weak or unchosen.** On the four market tests:
   - **Pain:** for users, 100/200 rate their network satisfaction 1–2 out of 5 [Dataset, weak]. For associations and alumni offices, the buyer's pain ("member engagement") is an assumption.
   - **Money:** individuals mostly will not pay (100/200 "no") [Dataset, weak]. Outplacement buyers have budget [Source]. Associations are unknown.
   - **Easy to reach:** associations and alumni offices can probably be listed, but that is an assumption. Sales cycles are long [Hypothesis].
   - **Growing:** no current figure. The only one is stale and flagged as unusable.

   With a vague dream outcome for the first-choice buyer (A, the organisation licence), this gets sold as a "member benefit". Its price will then be compared with LinkedIn, PeopleGrove and free AI assistants. That is competing on price.

**The value equation, scored for the buyer (the organisation):**
- **Dream outcome:** weak for associations ("engagement"). Strong for outplacement ("re-employed faster"), but no result is measured.
- **Likelihood:** about 1/10, with no evidence.
- **Time:** fast for the user [Built], but the buyer's result (a reply, an introduction, a placement) takes weeks and is not tracked [Not built].
- **Effort:** high, because of the data and consent work and because there is no admin view [Not built].

For the user alone, the scores are better on time and effort. But the user is not the one who pays.

## The questions I would ask the founder
1. Which one buyer, and what single result do they pay for: member retention, re-employment speed or introductions made? Could you measure it in a 90-day pilot?
2. What would you guarantee? For example: "X warm introductions answered per member in 60 days, or the pilot is free." What evidence makes that a safe promise?
3. Can the product deliver with only the data an outplacement provider already holds (CVs and job histories), with no relationship survey?
4. What is the outcome stack for the buyer, beyond the user's four screens? Sending, reply tracking and an admin report showing value are all [Not built]. Which is cheapest to add?
5. What does one full search cost? Can any per-member price cover it? This is open; `/founder-cfo` answers it.
6. What price would an outplacement provider or association accept, and who signs? This is open; `/founder-pricing` answers it, after buyer interviews through `/founder-consumer`.
7. How large is the reachable Spanish market of outplacement providers and associations? This is open; `/founder-competitors` sizes it against PeopleGrove, Graduway and the relationship-intelligence tools.

## If FUND IF: the conditions
Not applicable for a PASS. The vote would move to FUND IF with these:
- One buyer segment is chosen (outplacement looks strongest on evidence), with at least 3 buyer interviews that confirm the pain and the budget.
- The product runs on data that buyer already holds, with `opt_in` enforced.
- A small pilot produces a measured reply or introduction rate, the first evidence for perceived likelihood.
- The cost per search is measured, and a price is tested with a real offer that includes an outcome-based guarantee.
