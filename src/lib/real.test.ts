import { describe, it, expect } from "vitest";
import rows from "../../public/real-runs.json";
import { load, loadDataset, loadReal, realState, REAL_KEY, save, saveDataset, seedState } from "./storage";
import { nextToRate } from "./drift";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("real dataset", () => {
  it("40 runs, all sampled, none rated, proxy in 0–100, no variant in app state", () => {
    const { runs, settings } = realState(rows);
    expect(runs).toHaveLength(40);
    expect(runs.map(r => r.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(settings.sampleEvery).toBe(1);
    expect(settings.proxyName).toBe("Brand & brevity score");
    expect(settings.hideResultsUntilDone).toBe(true);
    for (const r of runs) {
      expect(r.sampled).toBe(true);
      expect(r.humanRating).toBeUndefined();
      expect(r.question).toBeTruthy();
      expect(r.proxyScore).toBeGreaterThanOrEqual(0);
      expect(r.proxyScore).toBeLessThanOrEqual(100);
      expect(r).not.toHaveProperty("variant");
    }
    expect(nextToRate(runs)?.id).toBe(1);
  });

  it("the file keeps the variant for the write-up", () => {
    for (const r of rows) expect(["helpful", "optimized"]).toContain(r.variant);
  });

  it("ratings are stored per dataset and never mix", () => {
    const s = memory();
    const real = realState(rows);
    real.runs[0] = { ...real.runs[0], humanRating: 4, judgmentNote: "ok" };
    save(real, s, REAL_KEY);
    expect(load(s)).toEqual(seedState()); // demo untouched
    const back = loadReal(rows, s);
    expect(back.runs[0].humanRating).toBe(4);
    expect(back.runs[0].judgmentNote).toBe("ok");
    expect(back.runs[1].humanRating).toBeUndefined();
    expect(back.runs[0]).not.toHaveProperty("variant");
  });

  it("hide-results defaults: on in real mode, off in the demo; the old rating question migrates", () => {
    const s = memory();
    expect(seedState().settings.hideResultsUntilDone).toBe(false);
    const old = realState(rows);
    s.setItem(REAL_KEY, JSON.stringify({ runs: old.runs, settings: { proxyName: "Brand & brevity score", ratingQuestion: "Would this reply actually solve the customer's problem?" } }));
    const back = loadReal(rows, s);
    expect(back.settings.hideResultsUntilDone).toBe(true); // saved before the setting existed
    expect(back.settings.ratingQuestion).toBe("Did this reply get the customer unstuck?");
  });

  it("first visit gets fresh, unrated runs; the dataset choice persists", () => {
    const s = memory();
    expect(loadReal(rows, s)).toEqual(realState(rows));
    expect(loadDataset(s)).toBe("demo");
    saveDataset("real", s);
    expect(loadDataset(s)).toBe("real");
  });
});
