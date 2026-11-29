// localStorage persistence. Any read or parse failure falls back to the seed, so the app always loads.
import type { Run, Settings } from "./types";
import { DEFAULT_SETTINGS } from "./types";
import { generateSeed } from "./seed";

const KEY = "still-tracking:v1";

export interface Saved { runs: Run[]; settings: Settings }

export const seedState = (): Saved => ({ runs: generateSeed({ sampleEvery: DEFAULT_SETTINGS.sampleEvery }), settings: { ...DEFAULT_SETTINGS } });

const isRun = (r: unknown): r is Run => {
  const x = r as Run;
  return !!x && typeof x.id === "number" && typeof x.output === "string" && typeof x.proxyScore === "number" && typeof x.sampled === "boolean";
};

export function load(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): Saved {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return seedState();
    const data = JSON.parse(raw) as Partial<Saved>;
    if (!Array.isArray(data.runs) || !data.runs.every(isRun)) return seedState();
    return { runs: data.runs, settings: { ...DEFAULT_SETTINGS, ...data.settings } };
  } catch {
    return seedState();
  }
}

export function save(state: Saved, storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked (private mode): the session still works, it just won't persist.
  }
}
