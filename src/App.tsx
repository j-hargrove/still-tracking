import { useEffect, useMemo, useRef, useState } from "react";
import type { Settings } from "./lib/types";
import { currentStatus, driftSpans, nextToRate, resample } from "./lib/drift";
import { load, save, seedState, type Saved } from "./lib/storage";
import { StatusBanner } from "./components/StatusBanner";
import { Chart } from "./components/Chart";
import { RatingQueue } from "./components/RatingQueue";
import { JudgmentLog } from "./components/JudgmentLog";
import { SettingsDrawer } from "./components/SettingsDrawer";

export default function App() {
  const [state, setState] = useState<Saved>(() => load());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [justRated, setJustRated] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const { runs, settings } = state;

  useEffect(() => save(state), [state]);

  // Everything below is derived from runs + settings, so a new rating updates the banner and chart at once.
  const status = useMemo(() => currentStatus(runs, settings), [runs, settings]);
  const spans = useMemo(() => driftSpans(runs, settings.windowSize, settings.driftThreshold), [runs, settings]);
  const queued = useMemo(() => nextToRate(runs), [runs]);
  const left = useMemo(() => runs.filter(r => r.sampled && r.humanRating == null).length, [runs]);

  const rate = (id: number, humanRating: number, judgmentNote: string) => {
    setJustRated(true);
    setState(s => ({
      ...s,
      runs: s.runs.map(r => (r.id === id ? { ...r, humanRating, judgmentNote: judgmentNote.trim() || undefined } : r)),
    }));
  };

  const saveSettings = (next: Settings) =>
    setState(s => ({ settings: next, runs: next.sampleEvery !== s.settings.sampleEvery ? resample(s.runs, next.sampleEvery) : s.runs }));

  const reset = () => {
    if (window.confirm("Reset the demo? Your ratings, notes and settings are replaced by the seed data.")) setState(seedState());
  };

  return (
    <main className="page">
      <header className="header">
        <div>
          <h1>Still Tracking?</h1>
          <p className="subtitle">Measure what you can. Check it still tracks. Keep judgment for the rest.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn ghost" ref={settingsButton} aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>Settings</button>
          <button type="button" className="btn ghost" onClick={reset}>Reset demo</button>
        </div>
      </header>

      <StatusBanner status={status} settings={settings} left={left} />

      <section aria-labelledby="chart-h" className="section">
        <h2 id="chart-h">{settings.proxyName} vs human rating</h2>
        <Chart runs={runs} spans={spans} proxyName={settings.proxyName} />
      </section>

      <section aria-labelledby="queue-h" className="section">
        <h2 id="queue-h">Rate the next sample</h2>
        <RatingQueue key={queued?.id ?? "done"} run={queued} left={left} proxyName={settings.proxyName} paused={settingsOpen} focusOnMount={justRated} onSubmit={rate} />
      </section>

      <section aria-labelledby="log-h" className="section">
        <h2 id="log-h">What the metric can't see</h2>
        <JudgmentLog runs={runs} />
      </section>

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onSave={saveSettings}
        onClose={() => { setSettingsOpen(false); settingsButton.current?.focus(); }}
      />
    </main>
  );
}
