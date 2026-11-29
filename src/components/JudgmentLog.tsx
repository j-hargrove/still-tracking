import type { Run } from "../lib/types";

// Every judgment note, by run. Shown as written: never scored, counted or averaged.
export function JudgmentLog({ runs }: { runs: Run[] }) {
  const notes = runs.filter(r => r.judgmentNote).sort((a, b) => a.id - b.id);
  return (
    <>
      <p className="hint section-hint">Notes from sampled reviews, kept as written. They are never scored or aggregated.</p>
      {notes.length ? (
        <ol className="panel log">
          {notes.map(r => (
            <li key={r.id} className="entry">
              <span className="label entry__run">Run {r.id}</span>
              <span className="entry__note">{r.judgmentNote}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="panel panel--pad empty">No notes yet.</p>
      )}
    </>
  );
}
