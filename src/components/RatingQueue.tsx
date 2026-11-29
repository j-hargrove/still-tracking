import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Run } from "../lib/types";
import { Icon } from "./Icon";

// Anchors for the ends and middle of the scale; 2 and 4 sit between them.
const ANCHORS: Record<number, string> = { 1: "No, makes it worse", 3: "Partly", 5: "Fully, and well-toned" };

interface Props {
  run: Run | null;
  left: number;
  proxyName: string;
  ratingQuestion: string;
  paused: boolean; // a dialog is open: number keys belong to it
  focusOnMount: boolean; // true right after a rating was saved, so keyboard rating carries on
  doneText: string; // shown when every sampled run is rated
  onSubmit: (id: number, rating: number, note: string) => void;
}

// Blind rating: the output text (and, in real mode, the customer's question) only. The proxy score is never shown here, so it can't anchor the rating.
export function RatingQueue({ run, left, proxyName, ratingQuestion, paused, focusOnMount, doneText, onSubmit }: Props) {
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

  if (!run) return <p className="panel panel--pad empty">{doneText}</p>;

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
        {run.question && (
          <figure className="question">
            <figcaption className="label">The customer asked</figcaption>
            <blockquote className="question__text">{run.question}</blockquote>
          </figure>
        )}
        <figure className="why__tile">
          <figcaption className="label why__label"><Icon name="quote" />The reply</figcaption>
          <blockquote className="reply">{run.output}</blockquote>
        </figure>

        <fieldset className="rating">
          <legend className="rating__question">{ratingQuestion} <span className="meta rating__hint">Keys 1–5</span></legend>
          <div className="rating__options">
            {[1, 2, 3, 4, 5].map(v => (
              <button key={v} type="button" className="rating__option" aria-pressed={rating === v} onClick={() => setRating(v)}
                aria-describedby={ANCHORS[v] ? `anchor-${v}` : undefined}>
                <span className="rating__num">{v}</span>
              </button>
            ))}
          </div>
          {/* Visible labels under 1, 3 and 5; screen readers get them through each button's aria-describedby. */}
          <div className="rating__anchors" aria-hidden="true">
            {[1, 3, 5].map(v => <span key={v} id={`anchor-${v}`} className={`rating__anchor rating__anchor--${v}`}>{ANCHORS[v]}</span>)}
          </div>
        </fieldset>

        <label className="note">
          <span className="label">Judgment note (optional): what does the metric miss here?</span>
          <input type="text" value={note} onChange={e => setNote(e.target.value)} maxLength={200} />
        </label>

        <div className="review__actions">
          <button type="submit" className="primary-button" disabled={rating == null}>Save rating</button>
          <span className="meta" aria-live="polite">{rating == null ? "Pick a rating to save." : `Rating ${rating}${ANCHORS[rating] ? `: ${ANCHORS[rating]}` : ""}.`}</span>
        </div>
      </div>
    </form>
  );
}
