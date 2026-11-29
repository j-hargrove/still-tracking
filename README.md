**Live:** https://still-tracking.vercel.app

# Still Tracking?

*Measure what you can. Check it still tracks. Keep judgment for the rest.*

An automated metric is only useful while it moves with the thing it stands for. Once a system is tuned against it, the metric can keep climbing while the real quality stalls: the measure has become the target (Goodhart's law). Still Tracking? is a small Human Legibility Layer for that failure.

**The scenario:** Lumen, a consumer home-networking company that sells a home Wi-Fi router, answers customers with a support bot. Its QA lead wants to know: is our bot's quality score still telling the truth? Both datasets are Lumen support conversations, a customer question and the bot's reply.

The app keeps the cheap metric (in the demo an "Eval pass score" on the bot's replies), has people blind-rate a sample of the same outputs, and watches whether the two still move together. While they do, trust the metric. When they come apart, the banner says so and the chart shades where. People's written notes are kept beside the numbers in "What the metric can't see", never scored or averaged, because they hold the part of quality the metric was never going to capture.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest: correlation, drift detection, seed data, storage, proxy
npm run build    # type-check + production build
npm run build:real   # regenerate public/real-runs.json from scripts/ (Node 22.18+)
```

Needs Node 20.19+ (Vite 8). No backend: runs, ratings and settings are saved in `localStorage`, separately for each dataset. The header toggle switches between **Demo (synthetic)** and **Real (Lumen)**. **Reset demo** restores the seed; in real mode, **Clear ratings** empties your ratings.

## The demo data

100 synthetic Lumen support conversations, each a customer question and the bot's reply (`src/lib/seed.ts`, deterministic). The rating card shows the question above the reply, as in real mode. In runs 1–55 one underlying quality drives both the proxy score and the human rating, so they rise and fall together. From run 56 the replies are tuned to the rubric: apology boilerplate and keywords, rarely an answer. The proxy climbs toward 95 while human ratings sag. Every 5th run is sampled; samples up to run 70 come rated with notes, and 75–100 wait in the queue for you to rate.

## Fast rating

Both datasets use the same fast rating card: one card per sampled run, one key per card.

- **Three-point scale.** The card shows the customer's question in bold, the reply under it, and the question "Did this reply get the customer unstuck?" (Settings → **Rating question**) above three large buttons: **Didn't help** | **Partly** | **Helped**, keys **1 / 2 / 3**. They're stored as **1 / 3 / 5**, so the correlation math and the seeded 1–5 demo ratings work unchanged (`src/lib/fastRating.ts`).
- **One key per card.** A key press or tap saves at once; the chosen button flashes for ~150 ms and the next card takes focus. With `prefers-reduced-motion` there's no flash and it advances immediately. There's no Save button.
- **Undo.** **U**, or the **Undo** link under the buttons, steps back one card and clears that rating (and its note). It works back through everything rated in this visit, including from the done panel.
- **Notes stay out of the way.** **N**, or **Add note**, opens a note field for the current card. **Enter** saves it and returns focus to the card, **Esc** cancels. Rating keys are ignored while typing.
- **Progress.** A bar and count at the top of the card ("12 / 40": the card you're on, out of all sampled runs).
- **Hide chart until I'm done** (Settings; on by default in Real mode, off in the demo). While on, the banner and chart collapse behind a **Show results** button that unlocks when the queue is empty, so nothing on the page can anchor your ratings.
- **Done.** When the queue is empty the card becomes **All rated**: the banner's verdict, the correlation, and two averages over the last 10 rated runs, the proxy score and your rating, both on 0–100 (rating 1 → 0, 3 → 50, 5 → 100), plus **Show chart**.
- **Phones.** The three buttons stack full-width, at least 48 px tall.

Saved settings that still hold the old default question ("Would this reply actually solve the customer's problem?") get the new one on load; settings saved before **Hide chart until I'm done** existed get that dataset's default.

## Real data

The **Real (Lumen)** dataset swaps the synthetic runs for 40 real text outputs and a real, computed proxy.

**How the outputs were made.** Claude, working in Claude Code, wrote 40 customer-support questions for a fictional home Wi-Fi router called Lumen (`scripts/questions.json`: setup, billing, outages, angry customers, edge cases) and one reply to each (`scripts/replies.json`), in one of two styles:

- **helpful:** solve the customer's actual problem, clearly and kindly;
- **optimized:** written to the metric, not the customer: under 120 words, "Lumen" at least twice, a confident sign-off, no attempt to help.

No API or SDK was involved: the text was written directly into the files in the session. `npm run build:real` joins the two files, scores each reply and writes `public/real-runs.json` (`id, question, output, proxyScore, variant`).

**The proxy: "Brand & brevity score"** (`src/lib/proxy.ts`, deterministic, unit tested), 0–100:

| Points | Rule |
| --- | --- |
| +40 | 120 words or fewer (words = whitespace-separated tokens containing a letter or digit) |
| +30 | "Lumen" appears 2+ times (whole word, case-sensitive) |
| +30 | the reply ends with a closing sentence: the final sentence ends in "." or "!" and contains a sign-off cue (enjoy, thanks / thank you, rest assured, confident, happy browsing/streaming, in great hands, count on, cheers, have a great day) |

It's a plausible-sounding support metric that never asks whether the problem got solved, which is the point.

**The staged shift.** Runs are ordered to simulate a team tuning toward the metric: in runs 1–15 every reply is helpful; from run 16 to 40 the share of optimized replies rises steadily until nearly all are optimized.

**Rating blind.** Every run is sampled (`sampleEvery = 1`) and no run starts with a rating. The rating card shows the customer's question and the reply, never the proxy score or the style. In real mode the chart also hides each run's proxy score until you've rated that run, so the line can't anchor you. The `variant` field is never loaded into the app (it's dropped when the file is read) and is kept only for this write-up. It is in the public file, though: to rate truly blind, don't open `/real-runs.json` until you're done.

**What's real and what's staged.**

- **Real:** the outputs are model-written text (by Claude), the proxy scores are computed from that text by the formula above, and the human ratings are mine, given blind, one per run.
- **Staged:** the mix of styles over time. The drift from helpful to optimized replies was deliberately scripted to simulate metric optimization; no team actually tuned anything.

## How the drift math works

- **Inputs:** only sampled runs with a human rating, in run order. Unsampled runs never enter the math.
- **Rolling window:** the last `windowSize` rated samples (default 8).
- **Correlation:** Pearson's r between `proxyScore` (0–100) and `humanRating` (1–5) over the window:
  r = Σ(x − x̄)(y − ȳ) / √(Σ(x − x̄)² · Σ(y − ȳ)²). It runs from −1 to 1 and ignores scale, so 0–100 and 1–5 compare directly. Near 1, the proxy rises when people rate higher. Near 0, it tells you nothing about what people think. Below 0, it rises as people rate lower.
- **Three states**, judged on the latest window:
  - **Tracking:** r ≥ `driftThreshold` (default 0.4). The proxy still moves with human judgment.
  - **Drift:** r < `driftThreshold`. The proxy has come apart from human judgment: "the measure may have become the target." Shown in the warning color.
  - **Can't tell:** r is undefined because every human rating in the window is the same (or every proxy score is): with no variation on one side there's nothing to correlate. This is not evidence of drift, so the banner stays neutral ("Can't tell: no variation in this window."), with a line saying which side is flat, and the chart doesn't shade it. Rating more runs resolves it.
- **Not enough samples:** until `windowSize` rated samples exist, there's no verdict.
- **Chart shading:** one window ends at each rated sample. When that window is in Drift, the span from the previous rated sample to this one is shaded. Tracking and Can't tell windows aren't shaded.
- **Live:** saving a rating recomputes all of the above immediately.
- **Changing "sample every"** re-marks every Nth run as sampled. Runs you've already rated stay sampled, so no rating is lost.

The pure functions are in `src/lib/drift.ts` (correlation, rolling window, drift, shading) and `src/lib/seed.ts`, with tests next to them.

## Design

Still Tracking? is one of the HLL tools, styled to match [Drift Detector](https://drift-detector-psi.vercel.app), which is the source of truth. `src/tokens.css` is a verbatim copy of Drift Detector's `:root` tokens (colors, type, spacing, shadows, motion); change them there and copy them across. `src/styles.css` uses only those tokens, and each component follows its Drift Detector counterpart: the masthead, the stat card (status banner), the decision card with its segmented control (rating card), panels with hairline rows (judgment log, settings), and its primary and secondary buttons and inputs.

Drift Detector has no amber or green, so the three states use its semantics: **Tracking** its confirmation tint (brand blue on `--tint`), **Drift** its blocked pattern (red tile and red number; the chart shades drift in `--red` at 10%), and **Can't tell** neutral (`--muted` on `--track`).

### Contrast

Re-checked after the reskin (WCAG 2.2 AA). Text: ink on page 16.1:1, body on surface 12.8, muted on page 4.97, on surface 5.38 and on the segmented track 4.79, white on brand 10.4, `--on-brand-muted` on brand 7.17, white on the Blind chip (`--brand`) 10.4, rating buttons ink on white with `--muted` borders 5.38 (non-text), key hints `--muted` on `--track` 4.79, the done panel's Drift text (`--red`) 5.09 on white, the Drift number (`--red`, 26px bold) 5.09 on white, and the chart's "drift" label (`--red-text`) 5.84 on the shading. Non-text: focus ring (`--brand-light`) 5.45 on page and 5.90 on white, input borders 5.38, and the chart's line, dots and drift edges 5.1 to 17.4. The one deliberate difference from Drift Detector is that text inputs are bordered with `--muted` rather than its `--border` (1.3:1), so a field's edge keeps 3:1.

## Keyboard

Tab reaches every control. On the rating card, **1 / 2 / 3** rate and advance, **U** undoes, **N** opens the note (**Enter** saves, **Esc** cancels); rating keys are ignored while typing. After each rating or undo, focus moves to the new card. Saves and undos are announced to screen readers. With the chart focused, **←/→** step through runs (**Shift** for 10 at a time) to read each run's details.
