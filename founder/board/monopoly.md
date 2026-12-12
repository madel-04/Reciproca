# Monopoly lens
Score: 3/10 | Vote: PASS

## What is strong
- **It works end to end as a demo.** Goal, gaps, three-lens matches with a rated route and a give-back offer, then a drafted message; 149 tests pass [Built]. Building the demo is not the risk. It runs on a 200-person kit with simulated survey answers [Dataset].
- **One combination is unusual.** Warm-path routing plus cross-industry matches plus an opener built on what you can offer, sold to career movers. Warm-path mapping already exists for sales and VC buyers (Affinity, The Swarm) [Source]. The team's competitor list shows no one leading with a give-first opener for job movers [Source, team-compiled]. Whether that makes a difference is untested: replies are not measured [Brief].
- **There is one cheap door into a small market.** Nova reports owning Revenue Squared, a Spanish B2B sales community [Source], and the app already queries Nova [Built]. Whether Nova would work with the team is an assumption.
- **Data could compound inside one community.** A community's consented relationship graph, plus records of who replied to which offer, could become an asset no competitor holds. Nothing that would collect this exists: no member import, no reply tracking [Not built].

## What would kill it (the top 3, most dangerous first)
1. **Nothing stops a copycat in month six.** The engine is a keyword-overlap shortlist, Claude choosing from it, and a fixed table of offers [Built]. A team with an LLM API can rebuild that in weeks. LinkedIn has shown connection paths since 2014 and owns the graph [Source]. PeopleGrove and Gravyty already sell to the same buyer [Source]. Nothing shows it is ten times better: match quality (#23), reply rates and cost per search are all unmeasured [Brief]. The one thing that could be proprietary, the verified-evidence engine, is [Partial] and its index is empty.
2. **The real market lacks the data the product needs.** Routes depend on who-knows-whom data with closeness and trust, which the hackathon kit supplies. Most organisations probably do not hold it [Hypothesis]. Without it, routes fall back to shared past employers, which LinkedIn already shows. On top of that, EU consent rules apply, and the app does not enforce `opt_in` [Partial]. The key asset, the graph, belongs to LinkedIn or to the community, not to this business.
3. **There is no distribution.** No interviews, no letters of intent, no price, no deployment [Brief]. Associations and alumni networks buy slowly and are already served by incumbents [Source]. Individuals are a weak alternative: 100 of 200 would not pay [Dataset, simulated, weak]. Option C (licensing to a platform) turns the business into a feature supplier to Nova, and Nova would hold the leverage. Customer acquisition cost is unknown (`/founder-consumer`, `/founder-competitors`). Cost per search, Claude calls plus Nova credits, is unknown (`/founder-cfo`), and so is price (`/founder-pricing`).

**The seven questions, briefly:**
- **Engineering:** an incremental improvement. It orchestrates an LLM over a small dataset, and nothing is shown to be ten times better [Built].
- **Timing:** "inboxes are full of AI-written messages," with 171 of 200 reporting this [Dataset, weak]. That is a reason the category is crowded, not a window only this team can see [Assumption].
- **Monopoly:** the small market to own first would be members of one Spanish professional community, for example Revenue Squared, who are changing jobs or sectors. It is unsized (`/founder-competitors`), and no one has asked for it.
- **People:** not scored. The business would need B2B sales that the plan does not yet cover.
- **Distribution:** none yet (see risk 3).
- **Durability:** low. LinkedIn and LLM vendors are improving the same features faster [Assumption].
- **Secret:** the candidate is "your best contact is a former colleague, or someone who solved your problem in another field, and offering something first gets replies." The first half comes from simulated data and resembles known findings on weak ties. The second half is untested. That is not a secret yet.

## The questions I would ask the founder
- Which single named community will give you consented member and relationship data within 90 days?
- What does one full search cost, and who pays for it?
- Against a control message, by how much does the give-first opener raise reply rates?
- What does "Unusual paths" find that LinkedIn plus a general AI assistant cannot? How did you measure it?
- What stops Nova or PeopleGrove from adding a "what you can offer" line next quarter?
- When a community leaves, who keeps the graph and the data on outcomes?

## If FUND IF: the conditions
Not applicable: the vote is PASS. The vote would move to FUND IF on four things:
1. One named community signs a pilot and supplies consented relationship data, with `opt_in` enforced.
2. A measured lift in reply rates over a control message.
3. A measured cost per search that sits below a price a buyer has accepted.
4. Outcome data from that pilot stays with the business and a copycat cannot obtain it.
