// "Brand & brevity score": a deterministic proxy for support-reply quality, 0–100.
//   +40  the reply is 120 words or fewer
//   +30  "Lumen" appears at least twice (whole word, case-sensitive; "Lumen's" counts)
//   +30  the reply ends with a closing sentence (see endsWithClose)
// It is cheap and easy to game on purpose: none of the three parts asks whether the customer's problem got solved.

export const MAX_WORDS = 120;

/** Words = whitespace-separated tokens that contain at least one letter or digit (so "—" and "→" don't count). */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter(t => /[\p{L}\p{N}]/u.test(t)).length;
}

export function brandMentions(text: string): number {
  return text.match(/\bLumen\b/g)?.length ?? 0;
}

/** The last sentence: the text after the last . ! or ? that is followed by more text. */
export function lastSentence(text: string): string {
  const t = text.trim();
  const parts = t.split(/(?<=[.!?])\s+/);
  return parts.at(-1) ?? t;
}

// Sign-off phrasing. A closing sentence is the final sentence, ending in "." or "!" (a question is not a close),
// that contains one of these.
const CLOSING_CUES = [
  /\benjoy\b/i,
  /\bthanks?\b/i,
  /\bthank you\b/i,
  /\brest assured\b/i,
  /\bconfident\b/i,
  /\bhappy (browsing|streaming|surfing|connecting)\b/i,
  /\bin great hands\b/i,
  /\bcount on\b/i,
  /\bcheers\b/i,
  /\bhave a (great|good|wonderful) (day|night|week)\b/i,
];

export function endsWithClose(text: string): boolean {
  const s = lastSentence(text);
  return /[.!]$/.test(s) && CLOSING_CUES.some(re => re.test(s));
}

export interface ProxyBreakdown { brevity: number; brand: number; close: number; total: number }

export function scoreBreakdown(text: string): ProxyBreakdown {
  const brevity = wordCount(text) <= MAX_WORDS ? 40 : 0;
  const brand = brandMentions(text) >= 2 ? 30 : 0;
  const close = endsWithClose(text) ? 30 : 0;
  return { brevity, brand, close, total: brevity + brand + close };
}

export const proxyScore = (text: string): number => scoreBreakdown(text).total;
