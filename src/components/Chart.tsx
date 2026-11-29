import { useState, type KeyboardEvent } from "react";
import type { Run } from "../lib/types";

// Hand-drawn SVG: x = run number, left axis = proxy 0–100, right axis = human rating 1–5 (scaled onto 0–100).
const W = 800, H = 300;
const M = { top: 22, right: 40, bottom: 34, left: 40 };
const PW = W - M.left - M.right, PH = H - M.top - M.bottom;

const humanToPct = (rating: number) => ((rating - 1) / 4) * 100;

interface Props { runs: Run[]; spans: [number, number][]; proxyName: string }

export function Chart({ runs, spans, proxyName }: Props) {
  const [active, setActive] = useState<number | null>(null); // run id under the pointer / keyboard cursor
  const n = runs.length;
  const maxId = runs.at(-1)?.id ?? 1, minId = runs[0]?.id ?? 1;
  const x = (id: number) => M.left + (maxId === minId ? 0 : ((id - minId) / (maxId - minId)) * PW);
  const y = (pct: number) => M.top + (1 - pct / 100) * PH;
  const colW = n > 1 ? PW / (n - 1) : PW;

  const rated = runs.filter(r => r.sampled && r.humanRating != null);
  const line = runs.map(r => `${x(r.id).toFixed(1)},${y(r.proxyScore).toFixed(1)}`).join(" ");
  const ticks = [minId, ...Array.from({ length: 10 }, (_, i) => (i + 1) * 10).filter(t => t > minId && t <= maxId)];
  const hovered = runs.find(r => r.id === active) ?? null;

  const onKey = (e: KeyboardEvent) => {
    if (!n) return;
    const i = runs.findIndex(r => r.id === active);
    const step = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowRight") setActive(runs[Math.min(n - 1, i < 0 ? 0 : i + step)].id);
    else if (e.key === "ArrowLeft") setActive(runs[Math.max(0, i < 0 ? n - 1 : i - step)].id);
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };

  const rLast = rated.at(-1);
  const summary = `${n} runs. ${proxyName} rises from ${runs[0]?.proxyScore ?? 0} to ${runs.at(-1)?.proxyScore ?? 0}. `
    + `${rated.length} runs rated by humans${rLast ? `, the latest (run ${rLast.id}) ${rLast.humanRating} of 5` : ""}. `
    + (spans.length ? `Drift shaded for runs ${spans.map(([a, b]) => `${a}–${b}`).join(", ")}.` : "No drift shaded.");

  return (
    <div className="chart">
      <div
        className="chart-frame"
        tabIndex={0}
        role="group"
        aria-label={`Chart. ${summary} Use the left and right arrow keys to read each run.`}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
          {spans.map(([a, b]) => (
            <g key={`${a}-${b}`} className="drift-span">
              <rect x={x(a)} y={M.top} width={Math.max(2, x(b) - x(a))} height={PH} />
              <line x1={x(a)} x2={x(a)} y1={M.top} y2={M.top + PH} />
              <line x1={x(b)} x2={x(b)} y1={M.top} y2={M.top + PH} />
              <text x={(x(a) + x(b)) / 2} y={M.top - 7} textAnchor="middle">drift</text>
            </g>
          ))}

          {[0, 25, 50, 75, 100].map(v => (
            <g key={v} className="grid">
              <line x1={M.left} x2={M.left + PW} y1={y(v)} y2={y(v)} />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end">{v}</text>
              <text x={M.left + PW + 8} y={y(v)} dy="0.32em">{1 + v / 25}</text>
            </g>
          ))}
          {ticks.map(t => (
            <text key={t} className="axis" x={x(t)} y={M.top + PH + 20} textAnchor="middle">{t}</text>
          ))}

          <polyline className="proxy-line" points={line} />
          {rated.map(r => (
            <circle key={r.id} className="human-dot" cx={x(r.id)} cy={y(humanToPct(r.humanRating!))} r={5} />
          ))}

          {hovered && (
            <g className="cursor">
              <line x1={x(hovered.id)} x2={x(hovered.id)} y1={M.top} y2={M.top + PH} />
              <circle className="proxy-point" cx={x(hovered.id)} cy={y(hovered.proxyScore)} r={4.5} />
              {hovered.humanRating != null && <circle className="human-dot active" cx={x(hovered.id)} cy={y(humanToPct(hovered.humanRating))} r={7} />}
            </g>
          )}

          {/* One invisible hit column per run, so the whole chart is hoverable, not just the marks. */}
          {runs.map(r => (
            <rect key={r.id} className="hit" x={x(r.id) - colW / 2} y={M.top} width={colW} height={PH} onMouseEnter={() => setActive(r.id)} />
          ))}
        </svg>

        {hovered && (
          <div className={`tooltip ${hovered.proxyScore > 50 || (hovered.humanRating ?? 0) > 3 ? "low" : "high"}`} role="status"
            style={{ left: `${Math.min(80, Math.max(20, (x(hovered.id) / W) * 100))}%` }}>
            <div className="tooltip-head">
              Run {hovered.id} · {new Date(hovered.timestamp).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
            </div>
            <div>{proxyName}: <b>{hovered.proxyScore}</b></div>
            <div>Human: <b>{hovered.humanRating != null ? `${hovered.humanRating} / 5` : hovered.sampled ? "awaiting rating" : "not sampled"}</b></div>
            <p className="tooltip-output">“{hovered.output}”</p>
          </div>
        )}
      </div>

      <ul className="legend" aria-label="Legend">
        <li><span className="key key-line" aria-hidden="true" />{proxyName} (0–100, left)</li>
        <li><span className="key key-dot" aria-hidden="true" />Human rating (1–5, right)</li>
        <li><span className="key key-drift" aria-hidden="true" />Correlation below threshold</li>
      </ul>
    </div>
  );
}
