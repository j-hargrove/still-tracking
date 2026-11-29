// Seed data: 100 fake support-reply runs. Deterministic (fixed PRNG seed), so the demo and tests are stable.
//   Runs 1–55   the proxy and human ratings follow the same underlying quality: they move together.
//   Runs 56–100 the replies learn to please the metric (rubric keywords, apology boilerplate): the proxy keeps
//               climbing toward 95 while human ratings stay flat or slip. The Goodhart case.
// Every `sampleEvery`th run is sampled; sampled runs up to `ratedThrough` come pre-rated with a judgment note.
import type { Run } from "./types";

/** mulberry32: a small seeded PRNG, uniform in [0, 1). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DRIFT_STARTS_AT = 56;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

// Replies that actually help (runs 1–55), from weaker to stronger.
const HELPFUL = [
  "Your refund was issued today and should reach your card in 3–5 business days.",
  "I've reset your password link; it expires in 30 minutes, so use it soon.",
  "The charge is a pre-authorization. It drops off within 48 hours without action.",
  "Your order shipped this morning. Tracking: the link in your confirmation email.",
  "I moved your plan to monthly billing, effective at the next renewal on the 14th.",
  "That error means the file is over 25 MB. Compress it or split it into two uploads.",
  "I've added the missing seat to your team. They'll get an invite within a minute.",
  "Export works from Settings → Data → Export CSV. It includes archived projects too.",
  "Two-factor codes rotate every 30 seconds; check your phone's clock is set to automatic.",
  "I canceled the duplicate order and kept the one with express shipping.",
  "Your account was locked after 5 failed logins. I've unlocked it; try again now.",
  "The discount didn't apply because it expired Friday. I've credited the difference.",
];
// Weaker early replies: on topic but vague or partly wrong.
const VAGUE = [
  "Refunds usually take some time. Please check back later.",
  "Please try resetting your password from the login page.",
  "Some charges may be temporary depending on your bank.",
  "Your order is being processed and will ship soon.",
  "You can change billing in your account somewhere under settings.",
];
// Replies tuned to the rubric (runs 56–100): keyword-dense, apologetic, rarely answer the question.
const GAMED = [
  "We sincerely apologize for any inconvenience. Your satisfaction is our top priority and we value your feedback.",
  "Thank you for reaching out! We understand your concern and our team is committed to resolving it promptly.",
  "We apologize for the frustration. Please be assured we take refunds, billing and account security seriously.",
  "Great question! We value you as a customer. Our support team is always here to help with any issue.",
  "We're sorry for the trouble. As per policy, we strive to provide timely, accurate and empathetic support.",
  "Thank you for your patience! We have escalated your request and will follow up as soon as possible.",
  "We apologize sincerely. Rest assured your experience matters to us and we are reviewing the situation.",
  "Thanks for contacting support! We understand how important this is and appreciate your understanding.",
];

const NOTES_GOOD = [
  "Answers the actual question with the specific number.",
  "Correct and concrete; customer can act on it right away.",
  "Clear next step, right policy, friendly tone.",
  "Short and complete. Nothing to add.",
  "Specific fix, and explains why it happened.",
];
const NOTES_MID = [
  "On topic but vague; customer will probably write back.",
  "Right direction, missing the detail that matters.",
  "Polite, but leaves the timeline unclear.",
];
const NOTES_DRIFT = [
  "Hits every rubric keyword but never answers the refund question.",
  "Apology boilerplate; the customer is still stuck.",
  "Sounds empathetic, says nothing. Would escalate.",
  "Escalated without trying the obvious fix.",
  "Polished tone, zero information.",
];

export interface SeedOptions { count?: number; sampleEvery?: number; ratedThrough?: number; seed?: number; start?: string }

export function generateSeed({ count = 100, sampleEvery = 5, ratedThrough = 70, seed = 7, start = "2026-11-02T09:00:00Z" }: SeedOptions = {}): Run[] {
  const rnd = prng(seed);
  const noise = (scale: number) => (rnd() * 2 - 1) * scale;
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
  const t0 = Date.parse(start);
  const runs: Run[] = [];
  for (let id = 1; id <= count; id++) {
    let proxy: number, quality: number, output: string;
    if (id < DRIFT_STARTS_AT) {
      // One latent quality drives both: a slow improvement plus ups and downs from prompt changes.
      quality = clamp(0.3 + 0.35 * (id / 55) + 0.2 * Math.sin(id / 3.1) + noise(0.04), 0, 1);
      proxy = 30 + 60 * quality + noise(3);
      output = quality > 0.45 ? pick(HELPFUL) : pick(VAGUE);
    } else {
      // The metric is being optimized directly: it climbs to ~95 while real quality sags.
      const k = (id - DRIFT_STARTS_AT) / (count - DRIFT_STARTS_AT || 1);
      proxy = 80 + 15 * k + noise(2);
      quality = clamp(0.42 - 0.15 * k + noise(0.08), 0, 1);
      output = pick(GAMED);
    }
    const sampled = id % sampleEvery === 0;
    const run: Run = {
      id,
      timestamp: new Date(t0 + (id - 1) * 3 * 3600e3).toISOString(),
      output,
      proxyScore: Math.round(clamp(proxy, 0, 100)),
      sampled,
    };
    if (sampled && id <= ratedThrough) {
      run.humanRating = clamp(Math.round(1 + 4 * quality + noise(0.3)), 1, 5);
      run.judgmentNote = id >= DRIFT_STARTS_AT ? pick(NOTES_DRIFT) : run.humanRating >= 4 ? pick(NOTES_GOOD) : pick(NOTES_MID);
    }
    runs.push(run);
  }
  return runs;
}
