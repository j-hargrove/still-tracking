export interface Run {
  id: number;            // run number, 1-based
  timestamp: string;     // ISO 8601
  output: string;        // short model output
  proxyScore: number;    // 0–100, the automated metric
  sampled: boolean;      // picked for human review
  humanRating?: number;  // 1–5
  judgmentNote?: string;
}

export interface Settings {
  proxyName: string;
  ratingQuestion: string; // shown above the 1–5 buttons on the rating card
  sampleEvery: number;    // every Nth run is sampled
  windowSize: number;     // rated samples in the rolling window
  driftThreshold: number; // correlation below this = drift
}

export const DEFAULT_SETTINGS: Settings = {
  proxyName: "Eval pass score",
  ratingQuestion: "Would this reply actually solve the customer's problem?",
  sampleEvery: 5,
  windowSize: 8,
  driftThreshold: 0.4,
};
