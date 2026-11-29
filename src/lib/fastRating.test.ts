import { describe, it, expect } from "vitest";
import { FAST_OPTIONS, keyToRating, progress, rate, ratingLabel, recentAverages, setNote, unrate } from "./fastRating";
import { nextToRate } from "./drift";
import { generateSeed } from "./seed";
import type { Run } from "./types";

const run = (id: number, extra: Partial<Run> = {}): Run => ({ id, output: `reply ${id}`, proxyScore: id * 10, sampled: true, ...extra });

describe("key mapping", () => {
  it("1 / 2 / 3 store as 1 / 3 / 5", () => {
    expect(keyToRating("1")).toBe(1);
    expect(keyToRating("2")).toBe(3);
    expect(keyToRating("3")).toBe(5);
  });
  it("other keys rate nothing", () => {
    for (const k of ["0", "4", "5", "u", "n", "Enter", " "]) expect(keyToRating(k)).toBeNull();
  });
  it("labels the three buttons, and reads seeded 2s and 4s by the nearest choice", () => {
    expect(FAST_OPTIONS.map(o => o.label)).toEqual(["Didn't help", "Partly", "Helped"]);
    expect([1, 2, 3, 4, 5].map(ratingLabel)).toEqual(["Didn't help", "Didn't help", "Partly", "Helped", "Helped"]);
  });
});

describe("advancing", () => {
  it("rating the current card moves the queue to the next unrated sample", () => {
    let runs = [run(1), run(2), run(3)];
    expect(nextToRate(runs)?.id).toBe(1);
    runs = rate(runs, 1, keyToRating("3")!);
    expect(runs[0].humanRating).toBe(5);
    expect(nextToRate(runs)?.id).toBe(2);
    runs = rate(runs, 2, keyToRating("1")!);
    runs = rate(runs, 3, keyToRating("2")!);
    expect(nextToRate(runs)).toBeNull();
    expect(progress(runs)).toEqual({ rated: 3, total: 3 });
  });
  it("continues after the seeded demo ratings (next card is run 75)", () => {
    const seed = generateSeed();
    expect(nextToRate(seed)?.id).toBe(75);
    expect(nextToRate(rate(seed, 75, 3))?.id).toBe(80);
    expect(progress(seed)).toEqual({ rated: 14, total: 20 });
  });
  it("a note is kept when the card is then rated", () => {
    const runs = rate(setNote([run(1)], 1, "  misses the refund  "), 1, 1);
    expect(runs[0]).toMatchObject({ humanRating: 1, judgmentNote: "misses the refund" });
    expect(setNote(runs, 1, "  ")[0].judgmentNote).toBeUndefined();
  });
});

describe("undo", () => {
  it("steps back one card: clears that rating and note, and it's next again", () => {
    let runs = [run(1), run(2), run(3)];
    runs = rate(runs, 1, 5);
    runs = setNote(rate(runs, 2, 1), 2, "wrong port");
    expect(nextToRate(runs)?.id).toBe(3);
    runs = unrate(runs, 2);
    expect(runs[1].humanRating).toBeUndefined();
    expect(runs[1].judgmentNote).toBeUndefined();
    expect(runs[0].humanRating).toBe(5); // earlier ratings untouched
    expect(nextToRate(runs)?.id).toBe(2);
    expect(progress(runs)).toEqual({ rated: 1, total: 3 });
  });
});

describe("recentAverages", () => {
  it("averages the last 10 rated runs, human rating scaled to 0–100", () => {
    const runs = Array.from({ length: 12 }, (_, i) => run(i + 1, { proxyScore: 100, humanRating: i < 2 ? 5 : 1 }));
    expect(recentAverages(runs)).toEqual({ proxy: 100, human: 0, count: 10 });
    expect(recentAverages([run(1, { humanRating: 3 }), run(2, { humanRating: 5 })])).toEqual({ proxy: 15, human: 75, count: 2 });
    expect(recentAverages([run(1)])).toBeNull();
  });
});
