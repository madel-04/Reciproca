# Product lens
Score: 4/10 | Vote: FUND IF

## What is strong
- **There is a one-sentence product in here.** "Find the person who already solved your problem, show who you know who knows them, and write a first message that starts with what you can give." That is clear and different from a list of people. [Built] All four screens exist and run end to end.
- **Care where nobody looks.** The give-back offer is chosen by a fixed rule from two survey answers, and it shows nothing when no pair fits instead of making one up (`lib/give-back.ts`). Route strength is computed in code, not by the model. The match percentage has a tooltip that says where it comes from. Stale responses are dropped when the goal changes. [Built] This is the right instinct: say less, but say only what is true.
- **Speed is good enough to feel interactive.** The first gap appears in about 2.3 s, the lenses in about 10 s and the message in about 2 s, all uncached. [Built]
- **The ending is honest.** The draft opens with the offer and is edited in a chat bubble. "Copy message" is the end, and the app never sends for you. [Built]

## What would kill it (the top 3, most dangerous first)
1. **The magic only works for people who are already in the dataset.** Routes, "What you can offer", "Doors" and the network ring all need a `personaId` (`lib/engine.ts`). A real newcomer who types a goal has no contacts, so every card says "None yet, write directly" and shows no offer. That newcomer is also matched against 200 people whose names are invented and who cannot be contacted. The first five minutes for a real user is a gap list plus cold strangers, which is the problem the product claims to fix. [Built, read in code] Importing an organisation's own members, relationships and consent is [Not built]. The team itself says most organisations lack relationship data [Hypothesis]. Until that exists, the core experience cannot be delivered to anyone.
2. **The experience stops at the moment value is created.** The user copies the text into another channel, and the product never learns whether the intro was asked for, forwarded or answered. Sending and reply tracking are [Not built]. Reply rate is not measured. Nothing brings the user back, and the need is episodic: a job or sector change [Dataset, simulated: 76/200 looking to change]. The seam is where it breaks, and it falls exactly at the step that proves the product works.
3. **It does too much and proves too little.** Three lenses plus Nova wildcards, a force-graph galaxy, voice input, a "Doors" box, a "You might be overlooking" insight and an unwired evidence engine [Partial] all compete for attention. Meanwhile match quality has never been tested (issue #23 [Not built]), and relevance comes from keyword overlap followed by a model pick [Built]. A user who gets one wrong-feeling match in the first three will not trust the warm path. [Assumption]

**What I would cut:** the lens toggles (show one ranked list of 3), the galaxy as the main view (use a list with the route drawn inline), voice input, Nova wildcards until there is a consent and cost story, and the evidence engine until it is wired in. Keep the goal, the gaps, 3 people with a route and an offer, and the message.

## The questions I would ask the founder
1. Describe the first five minutes for a member of a real association who has never been in your dataset. What appears on screen at minute two?
2. What is the one thing? Is it the matching, the warm route or the give-first message? If you could ship only one, which one?
3. What would make someone open this a second time? Is there anything to come back for after one message is copied?
4. When a member asks a contact for an intro, what does that contact see, and why would they forward it? That contact is part of your experience, and you do not own that step.
5. How many of your 3 matches would a real person call "obviously right"? What do the same-sector suggestions score on the same test? (Product validation step 2.)
6. What does one full search cost? Not measured, so it is an open question for `/founder-cfo`. Can the organisation's price carry it? That is for `/founder-pricing`.
7. Would a member let their relationships be used to route strangers to them? `opt_in` is [Partial], and the answer depends on `/founder-consumer` interviews.

## If FUND IF: the conditions
1. **A cold-start path that works.** A user with no persona gets a real route and a real offer. That could come from a minimal "add 5 people you know" step or from importing one pilot community's member list with enforced `opt_in`. Show it working on data that is not from the hackathon kit.
2. **A match-quality test before any new feature.** Real people rate the top 3 against same-sector suggestions, and the threshold is agreed in advance.
3. **Close the loop.** At minimum, ask "Did you send it? Did they reply?" in the app, and report reply rates from one pilot.
4. **Cut to one screen of value.** Gaps, then 3 people, then the message. The galaxy, the extra lenses, voice and wildcards wait until conditions 1 to 3 are met.
