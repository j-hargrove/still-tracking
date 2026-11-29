import type { Run } from "../lib/types";

// Every judgment note, by run. Shown as written: never scored, counted or averaged.
export function JudgmentLog({ runs }: { runs: Run[] }) {
  const notes = runs.filter(r => r.judgmentNote).sort((a, b) => a.id - b.id);
  return (
    <>
      <p className="muted">Notes from sampled reviews, kept as written. They are never scored or aggregated.</p>
      {notes.length ? (
        <ol className="log">
          {notes.map(r => (
            <li key={r.id}>
              <span className="log-run">Run {r.id}</span>
              <span>{r.judgmentNote}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">No notes yet.</p>
      )}
    </>
  );
}
