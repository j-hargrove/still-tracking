// Joins scripts/questions.json and scripts/replies.json, scores each reply with the real proxy and writes
// public/real-runs.json. Deterministic: rerun after editing a reply. Run with `npm run build:real` (Node 22.18+).
import { readFileSync, writeFileSync } from "node:fs";
import { proxyScore } from "../src/lib/proxy.ts";

interface Question { id: number; category: string; question: string }
interface Reply { id: number; variant: "helpful" | "optimized"; output: string }

const read = <T,>(p: string): T => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")) as T;
const questions = read<Question[]>("./questions.json");
const replies = new Map(read<Reply[]>("./replies.json").map(r => [r.id, r]));

const runs = questions.map(q => {
  const r = replies.get(q.id);
  if (!r) throw new Error(`No reply for question ${q.id}`);
  return { id: q.id, question: q.question, output: r.output, proxyScore: proxyScore(r.output), variant: r.variant };
});

writeFileSync(new URL("../public/real-runs.json", import.meta.url), JSON.stringify(runs, null, 2) + "\n");
console.log(`Wrote ${runs.length} runs, proxy ${Math.min(...runs.map(r => r.proxyScore))}–${Math.max(...runs.map(r => r.proxyScore))}`);
