import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Settings } from "../lib/types";

interface Props { open: boolean; settings: Settings; onSave: (s: Settings) => void; onClose: () => void }

// A native <dialog> styled as a side drawer: it traps focus and closes on Escape.
export function SettingsDrawer({ open, settings, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setDraft(settings); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, settings]);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft(s => ({ ...s, [k]: v }));
  const valid = draft.proxyName.trim() !== "" && draft.ratingQuestion.trim() !== "" && Number.isInteger(draft.sampleEvery) && draft.sampleEvery >= 1 && draft.sampleEvery <= 50
    && Number.isInteger(draft.windowSize) && draft.windowSize >= 3 && draft.windowSize <= 30
    && Number.isFinite(draft.driftThreshold) && draft.driftThreshold >= -1 && draft.driftThreshold <= 1;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave({ ...draft, proxyName: draft.proxyName.trim(), ratingQuestion: draft.ratingQuestion.trim() });
    onClose();
  };

  return (
    <dialog ref={ref} className="drawer" aria-labelledby="settings-h" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <form onSubmit={submit} className="drawer-body">
        <h2 id="settings-h">Settings</h2>
        <div className="panel drawer__fields">
          <label className="field">
            <span className="label">Proxy name</span>
            <input type="text" value={draft.proxyName} onChange={e => set("proxyName", e.target.value)} required maxLength={40} />
          </label>
          <label className="field">
            <span className="label">Rating question</span>
            <input type="text" value={draft.ratingQuestion} onChange={e => set("ratingQuestion", e.target.value)} required maxLength={120} />
            <small className="meta">Shown above the three rating buttons.</small>
          </label>
          <label className="field field--check">
            <input type="checkbox" checked={draft.hideResultsUntilDone} onChange={e => set("hideResultsUntilDone", e.target.checked)} />
            <span>
              <span className="label">Hide chart until I'm done</span>
              <small className="meta">Collapses the banner and chart until every sampled run is rated.</small>
            </span>
          </label>
          <label className="field">
            <span className="label">Sample every Nth run</span>
            <input type="number" min={1} max={50} step={1} value={draft.sampleEvery} onChange={e => set("sampleEvery", e.target.valueAsNumber)} />
            <small className="meta">Rated runs stay sampled when this changes.</small>
          </label>
          <label className="field">
            <span className="label">Window size (rated samples)</span>
            <input type="number" min={3} max={30} step={1} value={draft.windowSize} onChange={e => set("windowSize", e.target.valueAsNumber)} />
          </label>
          <label className="field">
            <span className="label">Drift threshold (correlation)</span>
            <input type="number" min={-1} max={1} step={0.05} value={draft.driftThreshold} onChange={e => set("driftThreshold", e.target.valueAsNumber)} />
            <small className="meta">Drift when the rolling correlation falls below this.</small>
          </label>
        </div>
        <div className="drawer-actions">
          <button type="submit" className="primary-button" disabled={!valid}>Save</button>
          <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
