// localStorage persistence. Any read or parse failure falls back to fresh data, so the app always loads.
// Each dataset is stored under its own key, so demo and real ratings never mix.
import type { Dataset, Run, Settings } from "./types";
import { DEFAULT_SETTINGS, OLD_RATING_QUESTION, REAL_SETTINGS } from "./types";
import { generateSeed } from "./seed";

const KEY = "still-tracking:v1"; // the demo; key unchanged so existing demo ratings survive
export const REAL_KEY = "still-tracking:real:v1";
const DATASET_KEY = "still-tracking:dataset";

type Reader = Pick<Storage, "getItem"> | undefined;
type Writer = Pick<Storage, "setItem"> | undefined;

export interface Saved { runs: Run[]; settings: Settings }

export const seedState = (): Saved => ({ runs: generateSeed({ sampleEvery: DEFAULT_SETTINGS.sampleEvery }), settings: { ...DEFAULT_SETTINGS } });

const isRun = (r: unknown): r is Run => {
  const x = r as Run;
  return !!x && typeof x.id === "number" && typeof x.output === "string" && typeof x.proxyScore === "number" && typeof x.sampled === "boolean";
};

export function load(storage: Reader = globalThis.localStorage, key = KEY, fresh: () => Saved = seedState): Saved {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return fresh();
    const data = JSON.parse(raw) as Partial<Saved>;
    if (!Array.isArray(data.runs) || !data.runs.every(isRun)) return fresh();
    const defaults = fresh().settings;
    const settings = { ...defaults, ...data.settings };
    if (settings.ratingQuestion === OLD_RATING_QUESTION) settings.ratingQuestion = defaults.ratingQuestion;
    return { runs: data.runs, settings };
  } catch {
    return fresh();
  }
}

export function save(state: Saved, storage: Writer = globalThis.localStorage, key = KEY): void {
  try {
    storage?.setItem(key, JSON.stringify(state));
  } catch {
    // Storage full or blocked (private mode): the session still works, it just won't persist.
  }
}

/* ---------- Real (Lumen) dataset ---------- */

/** A row of public/real-runs.json. `variant` exists in the file for the write-up only; it never enters app state. */
export interface RealRow { id: number; question: string; output: string; proxyScore: number; variant?: string }

/** Rows → runs: all sampled, none rated. Picks fields explicitly so `variant` is dropped. */
export const realState = (rows: readonly RealRow[]): Saved => ({
  runs: rows.map(({ id, question, output, proxyScore }) => ({ id, question, output, proxyScore, sampled: true })),
  settings: { ...REAL_SETTINGS },
});

/** Fresh rows from the file, with the user's saved ratings, notes and settings laid back on by run id. */
export function loadReal(rows: readonly RealRow[], storage: Reader = globalThis.localStorage): Saved {
  const fresh = realState(rows);
  const saved = load(storage, REAL_KEY, () => fresh);
  if (saved === fresh) return fresh;
  const byId = new Map(saved.runs.map(r => [r.id, r]));
  return {
    settings: saved.settings,
    runs: fresh.runs.map(r => {
      const s = byId.get(r.id);
      return s ? { ...r, sampled: s.sampled, humanRating: s.humanRating, judgmentNote: s.judgmentNote } : r;
    }),
  };
}

export async function fetchRealRows(url = `${import.meta.env.BASE_URL}real-runs.json`): Promise<RealRow[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return (await res.json()) as RealRow[];
}

export function loadDataset(storage: Reader = globalThis.localStorage): Dataset {
  try {
    return storage?.getItem(DATASET_KEY) === "real" ? "real" : "demo";
  } catch {
    return "demo";
  }
}

export function saveDataset(d: Dataset, storage: Writer = globalThis.localStorage): void {
  try { storage?.setItem(DATASET_KEY, d); } catch { /* not persisted */ }
}
