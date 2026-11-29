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
  const valid = draft.proxyName.trim() !== "" && Number.isInteger(draft.sampleEvery) && draft.sampleEvery >= 1 && draft.sampleEvery <= 50
    && Number.isInteger(draft.windowSize) && draft.windowSize >= 3 && draft.windowSize <= 30
    && Number.isFinite(draft.driftThreshold) && draft.driftThreshold >= -1 && draft.driftThreshold <= 1;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave({ ...draft, proxyName: draft.proxyName.trim() });
    onClose();
  };

  return (
    <dialog ref={ref} className="drawer" aria-labelledby="settings-h" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <form onSubmit={submit} className="drawer-body">
        <h2 id="settings-h">Settings</h2>
        <label>
          <span>Proxy name</span>
          <input type="text" value={draft.proxyName} onChange={e => set("proxyName", e.target.value)} required maxLength={40} />
        </label>
        <label>
          <span>Sample every Nth run</span>
          <input type="number" min={1} max={50} step={1} value={draft.sampleEvery} onChange={e => set("sampleEvery", e.target.valueAsNumber)} />
          <small className="muted">Rated runs stay sampled when this changes.</small>
        </label>
        <label>
          <span>Window size (rated samples)</span>
          <input type="number" min={3} max={30} step={1} value={draft.windowSize} onChange={e => set("windowSize", e.target.valueAsNumber)} />
        </label>
        <label>
          <span>Drift threshold (correlation)</span>
          <input type="number" min={-1} max={1} step={0.05} value={draft.driftThreshold} onChange={e => set("driftThreshold", e.target.valueAsNumber)} />
          <small className="muted">Drift when the rolling correlation falls below this.</small>
        </label>
        <div className="drawer-actions">
          <button type="submit" className="btn primary" disabled={!valid}>Save</button>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
