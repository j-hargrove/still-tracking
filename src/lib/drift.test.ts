import { describe, it, expect } from "vitest";
import { pearson, ratedSamples, rollingCorrelation, isDrift, currentStatus, driftSpans, nextToRate, resample } from "./drift";
import { bannerTitle, explain } from "./statusText";
import type { Run } from "./types";

const run = (id: number, proxyScore: number, humanRating?: number, sampled = true): Run =>
  ({ id, timestamp: "2026-01-01T00:00:00Z", output: `run ${id}`, proxyScore, sampled, ...(humanRating != null ? { humanRating } : {}) });

describe("pearson", () => {
  it("is 1 for a perfect positive line, −1 for a perfect negative one", () => {
    expect(pearson([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
  });
  it("matches a hand-computed value", () => {
    // x mean 3, y mean 3; Σdxdy = 8, Σdx² = 10, Σdy² = 10 → 0.8
    expect(pearson([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])).toBeCloseTo(0.8);
  });
  it("is null when undefined: under 2 pairs or no variation", () => {
    expect(pearson([], [])).toBeNull();
    expect(pearson([5], [3])).toBeNull();
    expect(pearson([10, 20, 30], [3, 3, 3])).toBeNull();
  });
  it("rejects series of different lengths", () => {
    expect(() => pearson([1, 2], [1])).toThrow();
  });
});

describe("rolling correlation", () => {
  const runs = [
    run(1, 50, 2), run(2, 99, undefined, false), run(3, 60, 3), run(4, 70, 4), run(5, 80, undefined), // 5: sampled, unrated
    run(6, 90, 5), run(7, 95, 1), run(8, 97, 1),
  ];
  it("uses only sampled runs with a rating, in run order", () => {
    expect(ratedSamples([...runs].reverse()).map(r => r.id)).toEqual([1, 3, 4, 6, 7, 8]);
  });
  it("one point per rated sample once the window is full, each over the last windowSize", () => {
    const pts = rollingCorrelation(runs, 4, 0.4);
    expect(pts.map(p => p.runId)).toEqual([6, 7, 8]);
    expect(pts[0].r!).toBeGreaterThan(0.95);              // 1, 3, 4, 6: 50/2 60/3 70/4 90/5, rising together
    expect(pts[0].drift).toBe(false);
    expect(pts[2].r!).toBeLessThan(0);                    // 4, 6, 7, 8: proxy keeps rising, ratings fall
    expect(pts[2].drift).toBe(true);
  });
  it("drift is a defined correlation below the threshold; undefined is not drift", () => {
    expect(isDrift(0.39, 0.4)).toBe(true);
    expect(isDrift(0.4, 0.4)).toBe(false);
    expect(isDrift(null, 0.4)).toBe(false);
  });
});

describe("status", () => {
  it("needs windowSize rated samples before judging", () => {
    expect(currentStatus([run(1, 50, 2), run(2, 60, 3)], { windowSize: 3, driftThreshold: 0.4 })).toEqual({ kind: "insufficient", rated: 2, needed: 1 });
  });
  it("tracking, then drift as new ratings come in", () => {
    const base = [run(1, 40, 1), run(2, 55, 2), run(3, 70, 4), run(4, 80, 5)];
    expect(currentStatus(base, { windowSize: 4, driftThreshold: 0.4 })).toMatchObject({ kind: "tracking", window: 4 });
    const later = [...base, run(5, 90, 1), run(6, 95, 1)];
    expect(currentStatus(later, { windowSize: 4, driftThreshold: 0.4 })).toMatchObject({ kind: "drift" });
  });
});

describe("drift spans", () => {
  it("shades from the previous rated sample to each drifting one, merging neighbours", () => {
    const runs = [run(5, 40, 1), run(10, 55, 2), run(15, 70, 4), run(20, 80, 5), run(25, 90, 1), run(30, 95, 1), run(35, 97, 1)];
    expect(rollingCorrelation(runs, 4, 0.4).map(p => p.drift)).toEqual([false, true, true, true]);
    expect(driftSpans(runs, 4, 0.4)).toEqual([[20, 35]]);
  });
  it("is empty while everything tracks", () => {
    expect(driftSpans([run(1, 10, 1), run(2, 20, 2), run(3, 30, 3)], 3, 0.4)).toEqual([]);
  });
});

describe("queue and resampling", () => {
  it("next to rate is the earliest sampled run without a rating", () => {
    expect(nextToRate([run(10, 50, undefined), run(5, 50, 3), run(15, 50, undefined), run(7, 50, undefined, false)])?.id).toBe(10);
    expect(nextToRate([run(5, 50, 3)])).toBeNull();
  });
  it("resample marks every Nth run and keeps rated runs sampled", () => {
    const runs = [run(1, 0, 4), run(2, 0, undefined, false), run(3, 0, undefined, true), run(4, 0, undefined, false)];
    expect(resample(runs, 2).map(r => r.sampled)).toEqual([true, true, false, true]);
  });
});

describe("can't tell", () => {
  // Tracking, then four rated samples that all got a 3 (window 4): the correlation is undefined.
  const runs = [run(5, 40, 1), run(10, 55, 2), run(15, 70, 4), run(20, 80, 5), run(25, 60, 3), run(30, 90, 3), run(35, 70, 3), run(40, 95, 3)];
  const settings = { windowSize: 4, driftThreshold: 0.4 };
  it("flat ratings in the window: a neutral 'can't tell', not drift", () => {
    expect(currentStatus(runs, settings)).toEqual({ kind: "cant-tell", r: null, window: 4, constant: "ratings" });
    expect(rollingCorrelation(runs, 4, 0.4).at(-1)).toMatchObject({ runId: 40, r: null, state: "cant-tell", drift: false });
  });
  it("flat proxy scores too", () => {
    const flatProxy = [run(5, 70, 1), run(10, 70, 2), run(15, 70, 4), run(20, 70, 5)];
    expect(currentStatus(flatProxy, settings)).toMatchObject({ kind: "cant-tell", constant: "proxy" });
  });
  it("isn't shaded as drift", () => {
    expect(rollingCorrelation(runs, 4, 0.4).map(p => p.state)).toEqual(["tracking", "tracking", "drift", "drift", "cant-tell"]);
    expect(driftSpans(runs, 4, 0.4)).toEqual([[25, 35]]); // drift windows end at 30 and 35; the flat one ending 40 isn't shaded
  });
});

describe("can't tell banner text", () => {
  const s = { proxyName: "Eval pass score", sampleEvery: 5, windowSize: 4, driftThreshold: 0.4 };
  it("neutral title, and the line says which side is flat", () => {
    const flatRatings = currentStatus([run(5, 40, 3), run(10, 55, 3), run(15, 70, 3), run(20, 80, 3)], s);
    const flatProxy = currentStatus([run(5, 70, 1), run(10, 70, 2), run(15, 70, 4), run(20, 70, 5)], s);
    expect(bannerTitle(flatRatings)).toBe("Can't tell: no variation in this window.");
    expect(bannerTitle(flatProxy)).toBe("Can't tell: no variation in this window.");
    expect(explain(flatRatings, s, 0)).toMatch(/every human rating is the same/);
    expect(explain(flatProxy, s, 0)).toMatch(/every Eval pass score is the same/);
  });
});
