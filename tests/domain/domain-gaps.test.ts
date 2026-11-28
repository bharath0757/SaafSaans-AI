import { describe, expect, it } from "vitest";
import { MAX_AQI, getAqiBand } from "@/domain/aqi";
import { getCookingFuelSpec } from "@/domain/constants/cooking";
import { indoorPm25 } from "@/domain/indoor";
import { compareTransport, getTransportSpec, listTransportModes } from "@/domain/transport";

describe("getAqiBand", () => {
  it("places every integer reading from 0 to 500 inside exactly one band", () => {
    for (let aqi = 0; aqi <= MAX_AQI; aqi += 1) {
      const band = getAqiBand(aqi);
      expect(aqi).toBeGreaterThanOrEqual(band.min);
      expect(aqi).toBeLessThanOrEqual(band.max);
    }
  });

  it("rounds fractional readings to the nearest whole AQI", () => {
    expect(getAqiBand(50.4).key).toBe("good");
    expect(getAqiBand(50.5).key).toBe("satisfactory");
  });

  it("keeps out-of-range and invalid readings inside the scale", () => {
    expect(getAqiBand(742).key).toBe("severe");
    expect(getAqiBand(-20).key).toBe("good");
    expect(getAqiBand(Number.NaN).key).toBe("good");
  });
});

describe("getCookingFuelSpec", () => {
  it("returns the matching spec for a known fuel", () => {
    expect(getCookingFuelSpec("biomass")).not.toEqual(getCookingFuelSpec("induction"));
  });

  it("falls back to the LPG default for missing or unknown fuels", () => {
    const lpg = getCookingFuelSpec("lpg");
    expect(getCookingFuelSpec(undefined)).toEqual(lpg);
    expect(getCookingFuelSpec(null)).toEqual(lpg);
    expect(getCookingFuelSpec("coal" as never)).toEqual(lpg);
  });
});

describe("transport model", () => {
  it("lists every mode and falls back to walking for an unknown one", () => {
    expect(listTransportModes()).toContain("car");
    expect(getTransportSpec("hoverboard" as never)).toEqual(getTransportSpec("walk"));
  });

  it("reports no difference when comparing a mode with itself", () => {
    const result = compareTransport({
      ambientPm25: 150,
      distanceKm: 10,
      modeA: "car",
      modeB: "car",
    });
    expect(result.pm25DeltaPct).toBe(0);
    expect(result.co2eDeltaGrams).toBe(0);
  });

  it("is antisymmetric: swapping the modes flips the deltas", () => {
    const base = { ambientPm25: 200, distanceKm: 12 };
    const ab = compareTransport({ ...base, modeA: "twoWheeler", modeB: "metro" });
    const ba = compareTransport({ ...base, modeA: "metro", modeB: "twoWheeler" });
    expect(ab.pm25DeltaPct).toBeCloseTo(-ba.pm25DeltaPct, 6);
    expect(ab.co2eDeltaGrams).toBeCloseTo(-ba.co2eDeltaGrams, 6);
    expect(ab.betterForCo2e).toBe(ba.betterForCo2e);
  });

  it("avoids dividing by zero when ambient PM2.5 is zero", () => {
    const result = compareTransport({ ambientPm25: 0, distanceKm: 5, modeA: "car", modeB: "bus" });
    expect(result.pm25DeltaPct).toBe(0);
  });
});

describe("indoorPm25 ventilation", () => {
  const sealed = { outdoorPm25: 200, homeType: "sealed", purifier: "none" } as const;

  it("lets more outdoor air in while ventilating", () => {
    const closed = indoorPm25(sealed);
    const open = indoorPm25({ ...sealed, ventilating: true });
    expect(open.indoorPm25).toBeGreaterThanOrEqual(closed.indoorPm25);
  });

  it("never lets a purifier raise indoor PM2.5", () => {
    const withPurifier = indoorPm25({ ...sealed, purifier: "large" });
    expect(withPurifier.indoorPm25).toBeLessThanOrEqual(indoorPm25(sealed).indoorPm25);
  });
});
