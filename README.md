**Live:** https://still-tracking.vercel.app

# Still Tracking?

*Measure what you can. Check it still tracks. Keep judgment for the rest.*

An automated metric is only useful while it moves with the thing it stands for. Once a system is tuned against it, the metric can keep climbing while the real quality stalls: the measure has become the target (Goodhart's law). Still Tracking? is a small Human Legibility Layer for that failure. It keeps the cheap metric (here an "Eval pass score" on support replies), has people blind-rate a sample of the same outputs, and watches whether the two still move together. While they do, trust the metric. When they come apart, the banner says so and the chart shades where. People's written notes are kept beside the numbers in "What the metric can't see", never scored or averaged, because they hold the part of quality the metric was never going to capture.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest: correlation, drift detection, seed data, storage
npm run build    # type-check + production build
```

Needs Node 20.19+ (Vite 8). No backend: runs, ratings and settings are saved in `localStorage`. **Reset demo** restores the seed.

## The demo data

100 fake support replies (`src/lib/seed.ts`, deterministic). In runs 1–55 one underlying quality drives both the proxy score and the human rating, so they rise and fall together. From run 56 the replies are tuned to the rubric: apology boilerplate and keywords, rarely an answer. The proxy climbs toward 95 while human ratings sag. Every 5th run is sampled; samples up to run 70 come rated with notes, and 75–100 wait in the queue for you to rate.

The rating card asks one question above the 1–5 buttons, by default "Would this reply actually solve the customer's problem?", with anchors under 1 ("No, makes it worse"), 3 ("Partly") and 5 ("Fully, and well-toned"). Change the question in Settings → **Rating question**. Saved settings from before this field existed get the default.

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

Re-checked after the reskin (WCAG 2.2 AA). Text: ink on page 16.1:1, body on surface 12.8, muted on page 4.97, on surface 5.38 and on the segmented track 4.79, white on brand 10.4, `--on-brand-muted` on brand 7.17, white on the Blind chip 7.4, the Drift number (`--red`, 26px bold) 5.09 on white, and the chart's "drift" label (`--red-text`) 5.84 on the shading. Non-text: focus ring (`--brand-light`) 5.45 on page and 5.90 on white, input borders 5.38, and the chart's line, dots and drift edges 5.1 to 17.4. The one deliberate difference from Drift Detector is that text inputs are bordered with `--muted` rather than its `--border` (1.3:1), so a field's edge keeps 3:1.

## Keyboard

Tab reaches every control. In the rating card, keys **1–5** pick a rating (ignored while typing in the note); after saving, focus moves to the next run. With the chart focused, **←/→** step through runs (**Shift** for 10 at a time) to read each run's details.
