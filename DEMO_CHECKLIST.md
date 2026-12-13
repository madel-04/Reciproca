# Demo preparation checklist

For the live demo on slide 3 of [PITCH_DECK.pptx](PITCH_DECK.pptx). The spoken steps are in [PITCH_SCRIPT.md](PITCH_SCRIPT.md) §3.

**The demo path:** Goal → example **Sergio T.** → **Find what I'm missing** → Gaps ("You might be overlooking Joaquín G.") → **Explore the universes** → click **Irene C.** → **Draft intro** → **Make it shorter** → **Copy message**.

## The day before

- [ ] On the presenting laptop: `npm install`, then `npm run build` **while online**. The fonts are bundled at build time.
- [ ] `.env.local` has the team's `ANTHROPIC_API_KEY`. Never show it on screen; never commit it.
- [ ] Optional: the `NOVA_MCP_*` settings in `.env.local` for live Nova wildcards. Without them, or if Nova is slow, the amber wildcard falls back to a built-in sample and the demo still works.
- [ ] Run the **full demo path once on this laptop**, including Irene's **Draft intro** and **Make it shorter**.
  - The app caches every answer in `data/cache/api/` on this laptop, so the stage run replays the same content instantly.
  - The cache is per laptop. If you switch laptops, run the path again there.
  - Never open the app with `?fresh=1` on the day: it bypasses the cache.
- [ ] Rehearse the whole pitch three times against a timer: under 5:00 every time.
- [ ] Rehearse the fallback (below) once.
- [ ] Record a screen video of the demo path as a last resort only. The judges want a live demo, not a video.

## One hour before

- [ ] Start the app with `npm run start` and open `http://localhost:3000` in Chrome or Edge.
- [ ] Run the demo path once more. Check that the gaps name **Joaquín G.** and that **Irene C.** appears with "You → Adrián L. → Irene C.".
- [ ] Reload the page so it opens on the Goal screen with the four example chips visible.
- [ ] Set the projector to 1280×720 or higher. The screens were checked at 1280×720 and at 125% zoom.
- [ ] Turn off notifications; close other tabs and apps; plug in the charger; stop automatic updates.
- [ ] Open PITCH_DECK.pptx in Presenter View, so the notes show on your screen only.
- [ ] Practise the switch from slide 3 to the browser and back (Alt+Tab, or a second screen).

## On stage

- [ ] On slide 3, say the set-up line, then switch to the browser.
- [ ] Don't read the percentages on the cards aloud: they are relative within each lens.
- [ ] Don't point at the amber wildcard. Call it "from Nova" only if its card shows a percentage.
- [ ] If a screen loads slowly, keep narrating the current step. Don't wait in silence.
- [ ] After "Copy message", switch back to slide 4.

## Fallback plan

| What goes wrong | What to do | What to say |
|---|---|---|
| A step stalls for more than 15 s, or there is no internet | Press **Demo** (top right). It loads Marisol's prepared results offline, with a "Demo data" label. Gaps → she's overlooking **Rocío A.** → **Explore the universes** → **Amparo N.** (blue) → **Draft intro** (the message opens with an offer to review Amparo's CV). | "Let me show you another person, with results we prepared earlier." |
| You click the wrong thing | Reload the page and start the path again; it answers from the cache. | "Let me take that again." |
| The app does not load | Show the backup video and narrate it with the same script. | "Here's the same flow, recorded." |
| No video either | Stay on slide 3 and walk through the screenshot on it. | Same script. |
| Running long | Cut demo step 8 and the "Why now" paragraph on slide 4. | Saves about 20 seconds. |

## After the pitch

- [ ] Stop the app (Ctrl+C in its terminal).
- [ ] Leave `data/cache/` alone: it is gitignored and holds no secrets, but it is the rehearsed run.
