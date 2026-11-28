import fc from "fast-check";
import { describe, it } from "vitest";
import { MAX_AQI, getAqiBand } from "@/domain/aqi";
import { computeAqi } from "@/domain/pollutants";

const BAND_ORDER = ["good", "satisfactory", "moderate", "poor", "veryPoor", "severe"];
const concentration = fc.double({ min: 0, max: 2000, noNaN: true });

describe("AQI invariants", () => {
  it("never leaves the 0-500 scale, whatever the concentrations", () => {
    fc.assert(
      fc.property(concentration, concentration, (pm25, pm10) => {
        const { aqi } = computeAqi({ pm25, pm10 });
        return aqi >= 0 && aqi <= MAX_AQI;
      }),
    );
  });

  it("never decreases when PM2.5 increases", () => {
    fc.assert(
      fc.property(concentration, concentration, (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        return computeAqi({ pm25: low }).aqi <= computeAqi({ pm25: high }).aqi;
      }),
    );
  });

  it("never decreases when PM10 increases", () => {
    fc.assert(
      fc.property(concentration, concentration, (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        return computeAqi({ pm10: low }).aqi <= computeAqi({ pm10: high }).aqi;
      }),
    );
  });

  it("takes the worse of the two pollutants", () => {
    fc.assert(
      fc.property(concentration, concentration, (pm25, pm10) => {
        const both = computeAqi({ pm25, pm10 }).aqi;
        return both === Math.max(computeAqi({ pm25 }).aqi, computeAqi({ pm10 }).aqi);
      }),
    );
  });

  it("moves to a worse band, never a better one, as the AQI rises", () => {
    const rank = (aqi: number) => BAND_ORDER.indexOf(getAqiBand(aqi).key);
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: MAX_AQI }),
        fc.integer({ min: 0, max: MAX_AQI }),
        (a, b) => {
          const [low, high] = a <= b ? [a, b] : [b, a];
          return rank(low) <= rank(high);
        },
      ),
    );
  });

  it("is deterministic: the same reading always gives the same result", () => {
    fc.assert(
      fc.property(
        concentration,
        concentration,
        (pm25, pm10) =>
          JSON.stringify(computeAqi({ pm25, pm10 })) === JSON.stringify(computeAqi({ pm25, pm10 })),
      ),
    );
  });
});
