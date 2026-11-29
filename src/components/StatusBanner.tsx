import type { Status } from "../lib/drift";
import type { Settings } from "../lib/types";
import { bannerTitle, explain, fmt } from "../lib/statusText";
import { Icon, type IconName } from "./Icon";

// Each state's icon. Drift uses Drift Detector's blocked pattern (red tile, red number);
// Tracking uses its confirmation tint; Can't tell and Not enough samples stay neutral.
const ICON: Record<Status["kind"], IconName> = { tracking: "check", drift: "alert", "cant-tell": "minus", insufficient: "clock" };

export function StatusBanner({ status, settings, left }: { status: Status; settings: Settings; left: number }) {
  const kind = status.kind;
  const title = bannerTitle(status);
  const r = kind === "insufficient" || kind === "cant-tell" ? null : status.r;
  return (
    <section className={`banner banner--${kind}`} aria-live="polite" aria-atomic="true" aria-label="Status">
      <span className="tile tile--lg banner__tile"><Icon name={ICON[kind]} size={20} /></span>
      <div className="banner__main">
        <p className="banner__title">{title}</p>
        <p className="banner__line">{explain(status, settings, left)}</p>
      </div>
      <div className="banner__stat">
        <span className="banner__r">{r === null ? "—" : fmt(r, settings.driftThreshold)}</span>
        <span className="label">correlation{kind === "insufficient" ? "" : `, last ${settings.windowSize}`}</span>
      </div>
    </section>
  );
}
