// The status banner's words. Pure, so they're tested without a DOM.
import type { Status } from "./drift";
import type { Settings } from "./types";

// Two decimals, or three when two would round onto the threshold ("0.40 … below 0.40").
export const fmt = (r: number, threshold: number) => {
  const digits = Math.abs(r - threshold) < 0.005 && r !== threshold ? 3 : 2;
  return (r < 0 ? "−" : "") + Math.abs(r).toFixed(digits);
};

export function explain(status: Status, s: Settings, left: number): string {
  if (status.kind === "insufficient") {
    const need = `Rate ${status.needed} more sampled run${status.needed === 1 ? "" : "s"} to compare the ${s.proxyName} with human judgment (the window is ${s.windowSize}).`;
    return left >= status.needed ? need
      : `${need} Only ${left} ${left === 1 ? "is" : "are"} left to rate: lower the window or “sample every” in Settings.`;
  }
  const over = `Over the last ${status.window} rated samples,`;
  if (status.kind === "cant-tell")
    return status.constant === "ratings"
      ? `${over} every human rating is the same, so there's no correlation to measure. Rate more runs.`
      : `${over} every ${s.proxyName} is the same, so there's no correlation to measure. Rate more runs.`;
  const t = fmt(s.driftThreshold, Infinity);
  if (status.kind === "tracking")
    return status.r >= 0.5
      ? `${over} the ${s.proxyName} rises and falls with human ratings.`
      : `${over} the correlation is above your drift threshold of ${t}, but the ${s.proxyName} only loosely follows human ratings.`;
  return status.r < 0
    ? `${over} the ${s.proxyName} moves against human ratings: higher scores, worse replies.`
    : `${over} the ${s.proxyName} no longer moves with human ratings (below ${t}).`;
}

// `left` = sampled runs still waiting for a rating.
export function bannerTitle(status: Status): string {
  return {
    drift: "Drift: the measure may have become the target",
    tracking: "Tracking",
    "cant-tell": "Can't tell: no variation in this window.",
    insufficient: "Not enough samples yet",
  }[status.kind];
}
