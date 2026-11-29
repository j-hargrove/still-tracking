import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Run } from "../lib/types";
import { FAST_OPTIONS, keyToRating } from "../lib/fastRating";

// After a choice, the chosen button flashes this long before the next card. Skipped with reduced motion.
export const FLASH_MS = 150;

const reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");

interface Props {
  run: Run;
  rated: number; // sampled runs rated so far
  total: number; // sampled runs in all
  proxyName: string;
  ratingQuestion: string;
  paused: boolean;       // a dialog is open: keys belong to it
  focusOnMount: boolean; // true after a rating or undo, so keyboard rating carries on
  canUndo: boolean;
  onRate: (id: number, rating: number) => void;
  onNote: (id: number, note: string) => void;
  onUndo: () => void;
}

// One card per sampled run, rated blind: the question and reply only, never the proxy score.
// Keys: 1 / 2 / 3 rate and advance, N opens the note, U (handled in App) undoes. Rating keys are ignored while typing.
export function RatingQueue({ run, rated, total, proxyName, ratingQuestion, paused, focusOnMount, canUndo, onRate, onNote, onUndo }: Props) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [draft, setDraft] = useState(run.judgmentNote ?? "");
  const card = useRef<HTMLDivElement>(null);
  const noteInput = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const choose = (rating: number) => {
    if (chosen != null) return; // already flashing toward the next card
    if (noteOpen && draft.trim() !== (run.judgmentNote ?? "")) onNote(run.id, draft); // don't lose an unsaved note
    setChosen(rating);
    const go = () => onRate(run.id, rating);
    if (reducedMotion()) go();
    else timer.current = setTimeout(go, FLASH_MS);
  };

  const openNote = () => setNoteOpen(true);
  useEffect(() => { if (noteOpen) noteInput.current?.focus(); }, [noteOpen]);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      const rating = keyToRating(e.key);
      if (rating != null) { e.preventDefault(); choose(rating); }
      else if (e.key === "n" || e.key === "N") { e.preventDefault(); openNote(); } // preventDefault: no stray "n" in the field
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The next card takes focus after a rating, so 1 / 2 / 3 keep working. Not on first load.
  useEffect(() => { if (focusOnMount) card.current?.focus(); }, [focusOnMount]);

  const saveNote = (e: FormEvent) => {
    e.preventDefault();
    onNote(run.id, draft);
    setNoteOpen(false);
    card.current?.focus();
  };

  const closeNote = () => { setDraft(run.judgmentNote ?? ""); setNoteOpen(false); card.current?.focus(); };

  const current = Math.min(rated + 1, total);

  return (
    <div className="review fast" ref={card} tabIndex={-1} role="group" aria-label={`Run ${run.id}, card ${current} of ${total}`}>
      <div className="fast__top">
        <span className="chip chip--blind">Blind</span>
        <span className="label">Run {run.id}</span>
        <span className="meta fast__hidden">{proxyName} hidden</span>
        <span className="fast__count">{current} / {total}</span>
      </div>
      <div className="progress" role="progressbar" aria-label="Rated" aria-valuemin={0} aria-valuemax={total} aria-valuenow={rated}
        aria-valuetext={`${rated} of ${total} rated`}>
        <span className="progress__fill" style={{ width: `${total ? (rated / total) * 100 : 0}%` }} />
      </div>

      <div className="fast__body">
        {run.question && <p className="fast__question">{run.question}</p>}
        <blockquote className="fast__reply">{run.output}</blockquote>

        <fieldset className="fast__rating">
          <legend className="rating__question">{ratingQuestion} <span className="meta rating__hint">Keys 1 · 2 · 3</span></legend>
          <div className="fast__options">
            {FAST_OPTIONS.map(o => (
              <button key={o.key} type="button" className={`fast__option${chosen === o.rating ? " is-chosen" : ""}`}
                aria-pressed={chosen === o.rating} disabled={chosen != null && chosen !== o.rating} onClick={() => choose(o.rating)}>
                <span className="fast__label">{o.label}</span>
                <kbd className="fast__key" aria-hidden="true">{o.key}</kbd>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="fast__links">
          <button type="button" className="link-button" onClick={onUndo} disabled={!canUndo}>Undo <kbd aria-hidden="true">U</kbd></button>
          {!noteOpen && (
            <button type="button" className="link-button" onClick={openNote}>
              {run.judgmentNote ? "Edit note" : "Add note"} <kbd aria-hidden="true">N</kbd>
            </button>
          )}
          {!noteOpen && run.judgmentNote && <span className="meta fast__saved-note">Note: {run.judgmentNote}</span>}
        </div>

        {noteOpen && (
          <form className="note fast__note" onSubmit={saveNote}>
            <label className="label" htmlFor={`note-${run.id}`}>Judgment note: what does the metric miss here?</label>
            <div className="fast__note-row">
              <input id={`note-${run.id}`} ref={noteInput} type="text" value={draft} maxLength={200}
                onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeNote(); } }} />
              <button type="submit" className="button-secondary">Save note</button>
            </div>
            <small className="meta">Enter saves, Esc cancels.</small>
          </form>
        )}
      </div>
    </div>
  );
}
