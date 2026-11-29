import type { Status } from "../lib/drift";
import type { Run, Settings } from "../lib/types";
import { bannerTitle, fmt } from "../lib/statusText";
import { recentAverages } from "../lib/fastRating";
import { Icon } from "./Icon";

interface Props {
  runs: Run[];
  status: Status;
  settings: Settings;
  canUndo: boolean;
  onUndo: () => void;
  onShowChart: () => void;
}

// Shown in place of the card once every sampled run is rated: the verdict, the correlation, and recent averages.
export function DonePanel({ runs, status, settings, canUndo, onUndo, onShowChart }: Props) {
  const avg = recentAverages(runs, 10);
  const r = status.kind === "tracking" || status.kind === "drift" ? fmt(status.r, settings.driftThreshold) : "—";
  return (
    <div className={`review done done--${status.kind}`} tabIndex={-1}>
      <div className="done__head">
        <span className="tile tile--lg done__tile"><Icon name="check" size={20} /></span>
        <div>
          <p className="done__title">All rated</p>
          <p className="done__verdict">{bannerTitle(status)}</p>
        </div>
      </div>
      <dl className="done__stats">
        <div><dt className="label">Correlation, last {settings.windowSize}</dt><dd className="done__num done__r">{r}</dd></div>
        {avg && <>
          <div><dt className="label">{settings.proxyName}, last {avg.count}</dt><dd className="done__num">{Math.round(avg.proxy)}</dd></div>
          <div><dt className="label">Your rating, last {avg.count} (0–100)</dt><dd className="done__num">{Math.round(avg.human)}</dd></div>
        </>}
      </dl>
      <div className="done__actions">
        <button type="button" className="primary-button" onClick={onShowChart}>Show chart</button>
        <button type="button" className="link-button" onClick={onUndo} disabled={!canUndo}>Undo last rating <kbd aria-hidden="true">U</kbd></button>
      </div>
    </div>
  );
}
