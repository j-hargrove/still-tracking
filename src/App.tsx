import { useEffect, useMemo, useRef, useState } from "react";
import type { Settings } from "./lib/types";
import { currentStatus, driftSpans, nextToRate, resample } from "./lib/drift";
import { load, save, seedState, type Saved } from "./lib/storage";
import { StatusBanner } from "./components/StatusBanner";
import { Chart } from "./components/Chart";
import { RatingQueue } from "./components/RatingQueue";
import { JudgmentLog } from "./components/JudgmentLog";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { Icon } from "./components/Icon";

// The sibling HLL tool. Linked from the header so the two read as a suite.
const DRIFT_DETECTOR_URL = "https://drift-detector-psi.vercel.app";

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
      <header className="masthead">
        <div className="masthead__top">
          <div className="brand">
            <span className="logo" aria-hidden="true">
              {/* Two lines moving together: the proxy still tracks judgment. */}
              <svg viewBox="0 0 44 44" width="44" height="44" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 31l7-7 5 3 9-11" stroke="currentColor" strokeWidth="2.25" />
                <path d="M9 25l7-7 5 3 9-11" stroke="currentColor" strokeOpacity=".4" strokeWidth="2" />
                <circle cx="30" cy="16" r="2.75" fill="currentColor" />
              </svg>
            </span>
            <div>
              <h1 className="wordmark"><span className="wordmark__a">Still</span> <span className="wordmark__b">Tracking?</span></h1>
              <p className="tagline label">
                HLL tools · <a href={DRIFT_DETECTOR_URL}>Drift Detector</a>
              </p>
            </div>
          </div>
          <div className="masthead__actions">
            <button type="button" className="button-secondary" ref={settingsButton} aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
              <Icon name="sliders" />Settings
            </button>
            <button type="button" className="button-secondary" onClick={reset}>
              <Icon name="reset" />Reset demo
            </button>
          </div>
        </div>
        <p className="lede">Measure what you can. Check it still tracks. Keep judgment for the rest.</p>
      </header>

      <StatusBanner status={status} settings={settings} left={left} />

      <section aria-labelledby="chart-h" className="section">
        <h2 id="chart-h">{settings.proxyName} vs human rating</h2>
        <div className="panel panel--pad">
          <Chart runs={runs} spans={spans} proxyName={settings.proxyName} />
        </div>
      </section>

      <section aria-labelledby="queue-h" className="section">
        <h2 id="queue-h">Rate the next sample</h2>
        <RatingQueue key={queued?.id ?? "done"} run={queued} left={left} proxyName={settings.proxyName} ratingQuestion={settings.ratingQuestion} paused={settingsOpen} focusOnMount={justRated} onSubmit={rate} />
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
