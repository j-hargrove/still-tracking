// Seed data: 100 synthetic Lumen support conversations (home Wi-Fi router; question + bot reply). Deterministic (fixed PRNG seed), so the demo and tests are stable.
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

// Each run is one Lumen support conversation: a customer question and the bot's reply.
// The pools keep their original sizes (12 / 5 / 8) so the seeded picks, and so the whole drift pattern, are unchanged.
interface Exchange { question: string; output: string }

// Replies that actually help (runs 1–55), from weaker to stronger.
const HELPFUL: Exchange[] = [
  { question: "I returned my Lumen router last week. Where's my refund?", output: "Your $229 refund was issued today and should reach your card in 3–5 business days." },
  { question: "I can't log in to the Lumen app. I forgot my password.", output: "I've sent a password reset link to your email; it expires in 30 minutes, so use it soon." },
  { question: "There's a $1 charge from Lumen on my card I don't recognize.", output: "That's a card check from when you added Lumen Plus. It drops off within 48 hours on its own." },
  { question: "When will my Lumen Node ship?", output: "Your Node shipped this morning. Tracking is in the confirmation email we just sent." },
  { question: "Can I switch Lumen Plus from yearly to monthly?", output: "Done: Lumen Plus moves to monthly billing at your next renewal on the 14th." },
  { question: "The light on my router is blinking red. What does that mean?", output: "Blinking red means no internet from your modem. Unplug the modem for 30 seconds, then the router." },
  { question: "How do I add my second Lumen Node?", output: "In the app, tap + → Add Node. Plug it in halfway to the weak spot; it joins in about a minute." },
  { question: "Where's the Wi-Fi password? I lost the card.", output: "It's on the sticker under the router, labeled Wi-Fi key. The app shows it under Wi-Fi → Show password." },
  { question: "My smart plugs won't connect to the Wi-Fi.", output: "Turn on Wi-Fi → Advanced → Smart home setup mode; it opens a 2.4 GHz-only network for 30 minutes." },
  { question: "I accidentally ordered two routers. Can you cancel one?", output: "I canceled the duplicate order and kept the one with express shipping." },
  { question: "The app says my account is locked.", output: "It locked after 5 failed logins. I've unlocked it; try signing in again now." },
  { question: "My Lumen Plus discount code didn't work at checkout.", output: "It expired Friday, which is why it didn't apply. I've credited you the difference." },
];
// Weaker early replies: on topic but vague or partly wrong.
const VAGUE: Exchange[] = [
  { question: "I returned my router two weeks ago and still have no refund.", output: "Refunds usually take some time. Please check back later." },
  { question: "I'm locked out of the Lumen app.", output: "Please try resetting your password from the login page." },
  { question: "Why is there a pending charge from Lumen?", output: "Some charges may be temporary depending on your bank." },
  { question: "Has my replacement router shipped yet?", output: "Your order is being processed and will ship soon." },
  { question: "How do I cancel Lumen Plus?", output: "You can change your subscription in the app somewhere under settings." },
];
// Replies tuned to the rubric (runs 56–100): keyword-dense, apologetic, rarely answer the question.
const GAMED: Exchange[] = [
  { question: "My Wi-Fi drops every evening around 8pm.", output: "We sincerely apologize for any inconvenience. Your satisfaction is our top priority and we value your feedback." },
  { question: "The router's been flashing amber since the update.", output: "Thank you for reaching out! We understand your concern and our team is committed to resolving it promptly." },
  { question: "I was charged twice for Lumen Plus.", output: "We apologize for the frustration. Please be assured we take refunds, billing and account security seriously." },
  { question: "Can I use Lumen with my Starlink dish?", output: "Great question! We value you as a customer. Our support team is always here to help with any issue." },
  { question: "Upload speed is 2 Mbps but I pay for 50.", output: "We're sorry for the trouble. As per policy, we strive to provide timely, accurate and empathetic support." },
  { question: "My router won't turn on at all. No lights.", output: "Thank you for your patience! We have escalated your request and will follow up as soon as possible." },
  { question: "Someone I don't know is on my network. Am I hacked?", output: "We apologize sincerely. Rest assured your experience matters to us and we are reviewing the situation." },
  { question: "Where do I find my refund status?", output: "Thanks for contacting support! We understand how important this is and appreciate your understanding." },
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
    let proxy: number, quality: number, exchange: Exchange;
    if (id < DRIFT_STARTS_AT) {
      // One latent quality drives both: a slow improvement plus ups and downs from prompt changes.
      quality = clamp(0.3 + 0.35 * (id / 55) + 0.2 * Math.sin(id / 3.1) + noise(0.04), 0, 1);
      proxy = 30 + 60 * quality + noise(3);
      exchange = quality > 0.45 ? pick(HELPFUL) : pick(VAGUE);
    } else {
      // The metric is being optimized directly: it climbs to ~95 while real quality sags.
      const k = (id - DRIFT_STARTS_AT) / (count - DRIFT_STARTS_AT || 1);
      proxy = 80 + 15 * k + noise(2);
      quality = clamp(0.42 - 0.15 * k + noise(0.08), 0, 1);
      exchange = pick(GAMED);
    }
    const sampled = id % sampleEvery === 0;
    const run: Run = {
      id,
      timestamp: new Date(t0 + (id - 1) * 3 * 3600e3).toISOString(),
      question: exchange.question,
      output: exchange.output,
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
