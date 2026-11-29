// Correlation and drift detection. Pure functions: no React, no storage.
import type { Run, Settings } from "./types";

/**
 * Pearson correlation of two equal-length series.
 * Returns null when it's undefined: fewer than 2 pairs, or either series has no variation
 * (e.g. every human rating in the window is the same).
 */
export function pearson(xs: readonly number[], ys: readonly number[]): number | null {
  const n = xs.length;
  if (n !== ys.length) throw new Error("pearson: series differ in length");
  if (n < 2) return null;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/** Sampled runs with a human rating, in run order. These are the only runs the correlation uses. */
export function ratedSamples(runs: readonly Run[]): Run[] {
  return runs.filter(r => r.sampled && r.humanRating != null).sort((a, b) => a.id - b.id);
}

/** A window's verdict. "cant-tell": r is undefined because the ratings (or the proxy scores) don't vary. */
export type WindowState = "tracking" | "drift" | "cant-tell";

export interface WindowPoint {
  runId: number;      // the rated sample that ends the window
  r: number | null;   // correlation over the window (null = undefined, see pearson)
  state: WindowState;
  drift: boolean;     // state === "drift"
}

/** Drift = the measure no longer tracks judgment: a defined correlation below the threshold. */
export const isDrift = (r: number | null, threshold: number): boolean => r !== null && r < threshold;

export const windowState = (r: number | null, threshold: number): WindowState =>
  r === null ? "cant-tell" : r < threshold ? "drift" : "tracking";

/**
 * Rolling correlation between proxyScore and humanRating, one point per rated sample once
 * `windowSize` rated samples exist. Each point covers that sample and the windowSize − 1 before it.
 */
export function rollingCorrelation(runs: readonly Run[], windowSize: number, threshold: number): WindowPoint[] {
  const rated = ratedSamples(runs);
  const out: WindowPoint[] = [];
  for (let end = windowSize; end <= rated.length; end++) {
    const win = rated.slice(end - windowSize, end);
    const r = pearson(win.map(x => x.proxyScore), win.map(x => x.humanRating as number));
    const state = windowState(r, threshold);
    out.push({ runId: win[win.length - 1].id, r, state, drift: state === "drift" });
  }
  return out;
}

export type Status =
  | { kind: "insufficient"; rated: number; needed: number }
  | { kind: "tracking" | "drift"; r: number; window: number }
  // r is undefined: every human rating (constant: "ratings") or every proxy score ("proxy") in the window is the same.
  | { kind: "cant-tell"; r: null; window: number; constant: "ratings" | "proxy" };

/** The banner's status: the latest window, or how many more ratings are needed. */
export function currentStatus(runs: readonly Run[], settings: Pick<Settings, "windowSize" | "driftThreshold">): Status {
  const rated = ratedSamples(runs).length;
  if (rated < settings.windowSize) return { kind: "insufficient", rated, needed: settings.windowSize - rated };
  const last = rollingCorrelation(runs, settings.windowSize, settings.driftThreshold).at(-1)!;
  if (last.r === null) {
    const win = ratedSamples(runs).slice(-settings.windowSize);
    const flat = (xs: number[]) => xs.every(x => x === xs[0]);
    return { kind: "cant-tell", r: null, window: settings.windowSize, constant: flat(win.map(x => x.humanRating!)) ? "ratings" : "proxy" };
  }
  return { kind: last.state === "drift" ? "drift" : "tracking", r: last.r, window: settings.windowSize };
}

/**
 * Run ranges to shade on the chart: from the previous rated sample to each rated sample whose window
 * is in drift. "Can't tell" windows aren't drift and aren't shaded. Adjacent spans are merged.
 * Returns [fromRunId, toRunId] pairs.
 */
export function driftSpans(runs: readonly Run[], windowSize: number, threshold: number): [number, number][] {
  const rated = ratedSamples(runs);
  const prevOf = new Map(rated.map((r, i) => [r.id, i > 0 ? rated[i - 1].id : r.id]));
  const spans: [number, number][] = [];
  for (const p of rollingCorrelation(runs, windowSize, threshold)) {
    if (!p.drift) continue;
    const from = prevOf.get(p.runId)!;
    const last = spans.at(-1);
    if (last && last[1] === from) last[1] = p.runId;
    else spans.push([from, p.runId]);
  }
  return spans;
}

/** The next sampled run without a human rating (the rating queue), or null. */
export const nextToRate = (runs: readonly Run[]): Run | null =>
  [...runs].sort((a, b) => a.id - b.id).find(r => r.sampled && r.humanRating == null) ?? null;

/** Re-apply the sampling rate: every Nth run is sampled. Rated runs stay sampled so no rating is lost. */
export const resample = (runs: readonly Run[], sampleEvery: number): Run[] =>
  runs.map(r => ({ ...r, sampled: r.id % sampleEvery === 0 || r.humanRating != null }));
