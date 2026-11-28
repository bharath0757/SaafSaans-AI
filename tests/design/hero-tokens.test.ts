import { describe, expect, it } from "vitest";
import { tokens } from "@/design/tokens";
import { contrastRatio } from "@/lib/contrast";

const WCAG_AA_NORMAL_TEXT = 4.5;

describe("verdict hero colours", () => {
  it.each(Object.entries(tokens.hero))(
    "white text on the %s hero meets WCAG AA (4.5:1)",
    (_band, hex) => {
      expect(contrastRatio("#FFFFFF", hex)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
    },
  );

  it("white text on the darker chip used for the stale badge stays readable", () => {
    // bg-black/30 over the lightest hero colour is at least as dark as the hero itself.
    const lightest = Object.values(tokens.hero).sort(
      (a, b) => contrastRatio("#FFFFFF", a) - contrastRatio("#FFFFFF", b),
    )[0];
    expect(contrastRatio("#FFFFFF", lightest ?? "#000000")).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL_TEXT,
    );
  });

  it("defines a hero colour for every AQI band", () => {
    expect(Object.keys(tokens.hero).sort()).toEqual(Object.keys(tokens.aqi).sort());
  });
});
