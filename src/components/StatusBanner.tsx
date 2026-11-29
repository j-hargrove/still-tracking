import type { Status } from "../lib/drift";
import type { Settings } from "../lib/types";
import { bannerTitle, explain, fmt } from "../lib/statusText";

export function StatusBanner({ status, settings, left }: { status: Status; settings: Settings; left: number }) {
  const kind = status.kind;
  const title = bannerTitle(status);
  const r = kind === "insufficient" || kind === "cant-tell" ? null : status.r;
  return (
    <section className={`banner ${kind}`} aria-live="polite" aria-atomic="true" aria-label="Status">
      <div className="banner-main">
        <p className="banner-title">{title}</p>
        <p className="banner-line">{explain(status, settings, left)}</p>
      </div>
      <div className="banner-stat">
        <span className="banner-r">{r === null ? "—" : fmt(r, settings.driftThreshold)}</span>
        <span className="banner-label">correlation{kind === "insufficient" ? "" : `, last ${settings.windowSize}`}</span>
      </div>
    </section>
  );
}
