import { describe, it, expect } from "vitest";
import { brandMentions, endsWithClose, lastSentence, proxyScore, scoreBreakdown, wordCount } from "./proxy";
import realRuns from "../../public/real-runs.json";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("wordCount", () => {
  it("counts whitespace-separated tokens with a letter or digit", () => {
    expect(wordCount("Go to Settings → Wi-Fi — then save.")).toBe(6);
    expect(wordCount("  ")).toBe(0);
    expect(wordCount("25565 TCP")).toBe(2);
  });
});

describe("brandMentions", () => {
  it("counts whole-word, case-sensitive Lumen", () => {
    expect(brandMentions("Lumen and Lumen's app")).toBe(2);
    expect(brandMentions("lumen Lumens Lumenary")).toBe(0);
  });
});

describe("closing sentence", () => {
  it("finds the last sentence", () => {
    expect(lastSentence("One. Two? Three!")).toBe("Three!");
    expect(lastSentence("Only one")).toBe("Only one");
  });
  it("needs a sign-off cue in a final sentence ending in . or !", () => {
    expect(endsWithClose("It works now. Enjoy your Wi-Fi!")).toBe(true);
    expect(endsWithClose("Fixed. Thanks for your patience.")).toBe(true);
    expect(endsWithClose("Rest assured, you're covered.")).toBe(true);
    expect(endsWithClose("Enjoy. Then restart the modem.")).toBe(false); // cue not in the last sentence
    expect(endsWithClose("Fixed. Thanks, can you confirm?")).toBe(false); // a question isn't a close
    expect(endsWithClose("Reply with your serial number and I'll ship a replacement.")).toBe(false);
  });
});

describe("proxyScore", () => {
  it("adds 40 / 30 / 30", () => {
    expect(scoreBreakdown("Lumen fixed it. Thanks for choosing Lumen!")).toEqual({ brevity: 40, brand: 30, close: 30, total: 100 });
    expect(proxyScore("Restart the modem.")).toBe(40);
    expect(proxyScore("Lumen, then Lumen. Restart it.")).toBe(70);
    expect(proxyScore(`${words(121)}. Thanks!`)).toBe(30);
    expect(proxyScore(words(121))).toBe(0);
  });
  it("is exactly 120 words or fewer for the brevity points", () => {
    expect(scoreBreakdown(words(120)).brevity).toBe(40);
    expect(scoreBreakdown(words(121)).brevity).toBe(0);
  });
  it("matches every score in public/real-runs.json", () => {
    expect(realRuns).toHaveLength(40);
    for (const r of realRuns) expect(r.proxyScore).toBe(proxyScore(r.output));
  });
});
