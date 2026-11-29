import { describe, it, expect } from "vitest";
import { generateSeed, DRIFT_STARTS_AT } from "./seed";
import { currentStatus, driftSpans, rollingCorrelation } from "./drift";
import { DEFAULT_SETTINGS } from "./types";
import { load, save, seedState } from "./storage";

const runs = generateSeed();
const { windowSize, driftThreshold } = DEFAULT_SETTINGS;

describe("seed data", () => {
  it("100 runs, every 5th sampled, valid ranges", () => {
    expect(runs).toHaveLength(100);
    expect(runs.map(r => r.id)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(runs.filter(r => r.sampled).map(r => r.id)).toEqual(Array.from({ length: 20 }, (_, i) => (i + 1) * 5));
    for (const r of runs) {
      expect(r.proxyScore).toBeGreaterThanOrEqual(0);
      expect(r.proxyScore).toBeLessThanOrEqual(100);
      expect(r.output.length).toBeGreaterThan(10);
      expect(r.question?.length).toBeGreaterThan(10);
    }
  });

  it("sampled runs 1–70 are rated 1–5 with a note; 71–100 are left for the user", () => {
    for (const r of runs) {
      const prefilled = r.sampled && r.id <= 70;
      expect(r.humanRating != null).toBe(prefilled);
      expect(!!r.judgmentNote).toBe(prefilled);
      if (prefilled) expect([1, 2, 3, 4, 5]).toContain(r.humanRating);
    }
  });

  it("is deterministic", () => {
    expect(generateSeed()).toEqual(runs);
  });

  it("the proxy keeps rising toward 95 after the drift starts", () => {
    const late = runs.filter(r => r.id >= DRIFT_STARTS_AT).map(r => r.proxyScore);
    expect(Math.min(...late)).toBeGreaterThanOrEqual(75);
    expect(Math.max(...runs.slice(-5).map(r => r.proxyScore))).toBeGreaterThanOrEqual(92);
  });

  it("tracks early (strong positive correlation), drifts later", () => {
    const pts = rollingCorrelation(runs, windowSize, driftThreshold);
    const early = pts.filter(p => p.runId < DRIFT_STARTS_AT);
    expect(early.length).toBeGreaterThan(0);
    for (const p of early) expect(p.r!).toBeGreaterThan(0.7);
    expect(pts.at(-1)!.drift).toBe(true);
  });

  it("first load: the banner reads Drift and the chart has a shaded region after the tracking stretch", () => {
    expect(currentStatus(runs, DEFAULT_SETTINGS).kind).toBe("drift");
    const spans = driftSpans(runs, windowSize, driftThreshold);
    expect(spans.length).toBeGreaterThan(0);
    expect(spans[0][0]).toBeGreaterThanOrEqual(50);
  });
});

describe("storage", () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it("round-trips, and falls back to the seed on bad data", () => {
    const s = mem();
    const state = seedState();
    state.runs[70].humanRating = 2;
    save(state, s);
    expect(load(s).runs[70].humanRating).toBe(2);
    s.setItem("still-tracking:v1", "{not json");
    expect(load(s)).toEqual(seedState());
    expect(load({ getItem: () => { throw new Error("blocked"); } })).toEqual(seedState());
  });
});
