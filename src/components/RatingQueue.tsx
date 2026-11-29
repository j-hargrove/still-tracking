import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Run } from "../lib/types";
import { Icon } from "./Icon";

const LABELS: Record<number, string> = { 1: "Poor", 2: "Weak", 3: "OK", 4: "Good", 5: "Excellent" };

interface Props {
  run: Run | null;
  left: number;
  proxyName: string;
  paused: boolean; // a dialog is open: number keys belong to it
  focusOnMount: boolean; // true right after a rating was saved, so keyboard rating carries on
  onSubmit: (id: number, rating: number, note: string) => void;
}

// Blind rating: the output text only. The proxy score is never shown here, so it can't anchor the rating.
export function RatingQueue({ run, left, proxyName, paused, focusOnMount, onSubmit }: Props) {
  const [rating, setRating] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const card = useRef<HTMLFormElement>(null);

  // Keys 1–5 pick a rating, unless the user is typing in a field.
  useEffect(() => {
    if (!run || paused) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable]")) return;
      if (/^[1-5]$/.test(e.key)) { setRating(Number(e.key)); e.preventDefault(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, paused]);

  // After a save, the next run replaces this component (keyed by run id); move focus to it so keyboard rating
  // continues. Not on first load: the page shouldn't grab focus.
  useEffect(() => {
    if (focusOnMount && run) card.current?.focus();
  }, [focusOnMount, run]);

  if (!run) return <p className="panel panel--pad empty">Every sampled run has a rating. Reset the demo or lower “sample every” in Settings to get more.</p>;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (rating == null) return;
    onSubmit(run.id, rating, note); // the next run's card mounts and takes focus
  };

  return (
    <form className="review" ref={card} tabIndex={-1} onSubmit={submit} aria-label={`Rate run ${run.id}`}>
      <div className="review__band">
        <span className="tile tile--glass" aria-hidden="true"><Icon name="eyeOff" size={20} /></span>
        <div>
          <div className="review__kicker">
            <span className="chip chip--dial">Blind</span>
            <span className="label">{left} sampled run{left === 1 ? "" : "s"} left</span>
          </div>
          <p className="review__title">Run {run.id}</p>
          <p className="review__meta">The {proxyName} is hidden so it can't anchor your rating.</p>
        </div>
      </div>

      <div className="review__body">
        <figure className="why__tile">
          <figcaption className="label why__label"><Icon name="quote" />The reply</figcaption>
          <blockquote className="reply">{run.output}</blockquote>
        </figure>

        <fieldset className="rating">
          <legend className="label">How good is this reply? <span className="rating__hint">Keys 1–5</span></legend>
          <div className="rating__options">
            {[1, 2, 3, 4, 5].map(v => (
              <button key={v} type="button" className="rating__option" aria-pressed={rating === v} onClick={() => setRating(v)}>
                <span className="rating__num">{v}</span>
                <span className="rating__word">{LABELS[v]}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <label className="note">
          <span className="label">Judgment note (optional): what does the metric miss here?</span>
          <input type="text" value={note} onChange={e => setNote(e.target.value)} maxLength={200} />
        </label>

        <div className="review__actions">
          <button type="submit" className="primary-button" disabled={rating == null}>Save rating</button>
          <span className="meta" aria-live="polite">{rating == null ? "Pick a rating to save." : `Rating ${rating}: ${LABELS[rating]}.`}</span>
        </div>
      </div>
    </form>
  );
}
