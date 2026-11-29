import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Dataset, Settings } from "./lib/types";
import { currentStatus, driftSpans, nextToRate, resample } from "./lib/drift";
import { fetchRealRows, load, loadDataset, loadReal, realState, REAL_KEY, save, saveDataset, seedState, type RealRow, type Saved } from "./lib/storage";
import { StatusBanner } from "./components/StatusBanner";
import { Chart } from "./components/Chart";
import { RatingQueue } from "./components/RatingQueue";
import { JudgmentLog } from "./components/JudgmentLog";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { Icon } from "./components/Icon";

// The sibling HLL tool. Linked from the header so the two read as a suite.
const DRIFT_DETECTOR_URL = "https://drift-detector-psi.vercel.app";

const DATASETS: { id: Dataset; label: string }[] = [
  { id: "demo", label: "Demo (synthetic)" },
  { id: "real", label: "Real (Lumen)" },
];

export default function App() {
  const [dataset, setDataset] = useState<Dataset>(() => loadDataset());
  const [demo, setDemo] = useState<Saved>(() => load());
  const [real, setReal] = useState<Saved | null>(null); // fetched from /real-runs.json on first use
  const [realRows, setRealRows] = useState<RealRow[] | null>(null);
  const [realError, setRealError] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);

  useEffect(() => saveDataset(dataset), [dataset]);
  useEffect(() => save(demo), [demo]);
  useEffect(() => { if (real) save(real, undefined, REAL_KEY); }, [real]);

  useEffect(() => {
    if (dataset !== "real" || real || realError) return;
    let live = true;
    fetchRealRows()
      .then(rows => { if (live) { setRealRows(rows); setReal(loadReal(rows)); } })
      .catch(() => { if (live) setRealError(true); });
    return () => { live = false; };
  }, [dataset, real, realError]);

  const isReal = dataset === "real";
  const state = isReal ? real : demo;
  const setState = (f: (s: Saved) => Saved) => (isReal ? setReal(s => (s ? f(s) : s)) : setDemo(f));

  const reset = () => {
    if (isReal) {
      if (realRows && window.confirm("Clear your Lumen ratings? All 40 ratings and notes are removed.")) setReal(realState(realRows));
    } else if (window.confirm("Reset the demo? Your ratings, notes and settings are replaced by the seed data.")) {
      setDemo(seedState());
    }
  };

  const switchTo = (d: Dataset) => {
    if (d === dataset) return;
    setRealError(false);
    setDataset(d);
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
              <p className="scenario">Lumen Support: is our bot's quality score still telling the truth?</p>
              <p className="tagline label">
                HLL tools · <a href={DRIFT_DETECTOR_URL}>Drift Detector</a>
              </p>
            </div>
          </div>
          <div className="masthead__actions">
            <div className="segmented" role="group" aria-label="Dataset">
              {DATASETS.map(d => (
                <button key={d.id} type="button" className="segmented__option" aria-pressed={dataset === d.id} onClick={() => switchTo(d.id)}>
                  {d.label}
                </button>
              ))}
            </div>
            <button type="button" className="button-secondary" ref={settingsButton} aria-haspopup="dialog" disabled={!state} onClick={() => setSettingsOpen(true)}>
              <Icon name="sliders" />Settings
            </button>
            <button type="button" className="button-secondary" disabled={!state} onClick={reset}>
              <Icon name="reset" />{isReal ? "Clear ratings" : "Reset demo"}
            </button>
          </div>
        </div>
        <p className="lede">Measure what you can. Check it still tracks. Keep judgment for the rest.</p>
      </header>

      {state ? (
        <Dashboard
          key={dataset}
          isReal={isReal}
          state={state}
          setState={setState}
          settingsOpen={settingsOpen}
          settingsButton={settingsButton}
          onCloseSettings={() => setSettingsOpen(false)}
        />
      ) : (
        <p className="panel panel--pad empty section" role="status">
          {realError ? "Couldn't load the Lumen outputs. Switch to Demo and back to try again." : "Loading the Lumen outputs…"}
        </p>
      )}
    </main>
  );
}

interface DashboardProps {
  isReal: boolean;
  state: Saved;
  setState: (f: (s: Saved) => Saved) => void;
  settingsOpen: boolean;
  settingsButton: RefObject<HTMLButtonElement | null>;
  onCloseSettings: () => void;
}

// One dataset's view. Keyed by dataset in App, so switching datasets starts it fresh.
function Dashboard({ isReal, state, setState, settingsOpen, settingsButton, onCloseSettings }: DashboardProps) {
  const [justRated, setJustRated] = useState(false);
  const { runs, settings } = state;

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

  return (
    <>
      <StatusBanner status={status} settings={settings} left={left} />

      <section aria-labelledby="chart-h" className="section">
        <h2 id="chart-h">{settings.proxyName} vs human rating</h2>
        <div className="panel panel--pad">
          <Chart runs={runs} spans={spans} proxyName={settings.proxyName}
            source={isReal ? "Real model outputs, rated by a human." : "Synthetic data"} blindUnrated={isReal} />
        </div>
      </section>

      <section aria-labelledby="queue-h" className="section">
        <h2 id="queue-h">Rate the next sample</h2>
        <RatingQueue key={queued?.id ?? "done"} run={queued} left={left} proxyName={settings.proxyName} ratingQuestion={settings.ratingQuestion}
          paused={settingsOpen} focusOnMount={justRated} onSubmit={rate}
          doneText={isReal ? "Every Lumen reply has a rating." : "Every sampled run has a rating. Reset the demo or lower “sample every” in Settings to get more."} />
      </section>

      <section aria-labelledby="log-h" className="section">
        <h2 id="log-h">What the metric can't see</h2>
        <JudgmentLog runs={runs} />
      </section>

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onSave={saveSettings}
        onClose={() => { onCloseSettings(); settingsButton.current?.focus(); }}
      />
    </>
  );
}
