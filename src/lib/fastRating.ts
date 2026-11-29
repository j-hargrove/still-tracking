// Fast rating: a three-point scale, one key per card, with undo. Pure, so it's tested without a DOM.
// The three choices are stored as 1 / 3 / 5, so the correlation math and the seeded 1–5 ratings work unchanged.
import type { Run } from "./types";

export interface FastOption { key: "1" | "2" | "3"; rating: 1 | 3 | 5; label: string }

export const FAST_OPTIONS: readonly FastOption[] = [
  { key: "1", rating: 1, label: "Didn't help" },
  { key: "2", rating: 3, label: "Partly" },
  { key: "3", rating: 5, label: "Helped" },
];

/** "1" → 1, "2" → 3, "3" → 5; anything else → null. */
export const keyToRating = (key: string): 1 | 3 | 5 | null => FAST_OPTIONS.find(o => o.key === key)?.rating ?? null;

/** The label for a stored 1–5 rating, by nearest choice (seeded 2s and 4s read as Partly). */
export const ratingLabel = (rating: number): string => (rating <= 2 ? FAST_OPTIONS[0] : rating >= 4 ? FAST_OPTIONS[2] : FAST_OPTIONS[1]).label;

export const rate = (runs: readonly Run[], id: number, humanRating: number): Run[] =>
  runs.map(r => (r.id === id ? { ...r, humanRating } : r));

/** The note for one run; an empty note removes it. */
export const setNote = (runs: readonly Run[], id: number, note: string): Run[] =>
  runs.map(r => (r.id === id ? { ...r, judgmentNote: note.trim() || undefined } : r));

/** Undo one rating: clears that run's rating and note, so it's back in the queue. */
export const unrate = (runs: readonly Run[], id: number): Run[] =>
  runs.map(r => (r.id === id ? { ...r, humanRating: undefined, judgmentNote: undefined } : r));

/** Progress through the sampled runs: how many are rated, out of how many. */
export function progress(runs: readonly Run[]): { rated: number; total: number } {
  const sampled = runs.filter(r => r.sampled);
  return { rated: sampled.filter(r => r.humanRating != null).length, total: sampled.length };
}

const toPct = (rating: number) => ((rating - 1) / 4) * 100;

/** Done-state averages over the last `n` rated runs: proxy (0–100) and human rating scaled from 1–5 to 0–100. */
export function recentAverages(runs: readonly Run[], n = 10): { proxy: number; human: number; count: number } | null {
  const last = runs.filter(r => r.sampled && r.humanRating != null).sort((a, b) => a.id - b.id).slice(-n);
  if (!last.length) return null;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return { proxy: mean(last.map(r => r.proxyScore)), human: mean(last.map(r => toPct(r.humanRating!))), count: last.length };
}
