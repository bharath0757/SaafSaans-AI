import { describe, expect, it } from "vitest";
import {
  buildCurrentReading,
  extractCurrentPollutants,
  findBestWindow,
} from "@/services/air-quality/transform";
import type { HourlyAqiPoint } from "@/services/air-quality/types";

const point = (hour: number, aqi: number): HourlyAqiPoint => ({
  time: `2026-11-19T${String(hour).padStart(2, "0")}:00`,
  hour,
  pm25: 50,
  pm10: 80,
  aqi,
  bandKey: "moderate",
});

/** Hourly points 6:00-18:00 that are bad everywhere except `cleanHours`. */
const dayWithCleanHours = (cleanHours: number[]) =>
  Array.from({ length: 13 }, (_, i) => point(6 + i, cleanHours.includes(6 + i) ? 60 : 300));

describe("findBestWindow", () => {
  it("omits the window when daytime readings are absent or separated by gaps", () => {
    expect(findBestWindow([point(2, 100), point(23, 100)])).toBeUndefined();
    expect(findBestWindow([point(10, 90), point(12, 60), point(13, 60)])).toBeUndefined();
  });

  it("picks the three consecutive daytime hours with the lowest total AQI", () => {
    const window = findBestWindow(dayWithCleanHours([14, 15, 16]));
    expect(window).toMatchObject({ startHour: 14, endHour: 17, avgAqi: 60 });
  });

  it("labels afternoon hours in 12-hour PM time", () => {
    expect(findBestWindow(dayWithCleanHours([13, 14, 15]))?.label).toBe("1:00 PM – 4:00 PM");
  });

  it("labels a window that starts in the morning and ends after noon", () => {
    expect(findBestWindow(dayWithCleanHours([10, 11, 12]))?.label).toBe("10:00 AM – 1:00 PM");
  });

  it("labels noon as 12:00 PM, not 12:00 AM", () => {
    expect(findBestWindow(dayWithCleanHours([12, 13, 14]))?.label).toBe("12:00 PM – 3:00 PM");
  });
});

describe("extractCurrentPollutants", () => {
  const data = (current?: { pm2_5?: number | null; pm10?: number | null }) =>
    ({ current, hourly: { time: [], pm2_5: [], pm10: [] } }) as never;

  it("prefers the current reading", () => {
    expect(extractCurrentPollutants(data({ pm2_5: 120, pm10: 200 }), point(9, 100))).toEqual({
      pm25: 120,
      pm10: 200,
    });
  });

  it("falls back to the first hourly point when current is missing or null", () => {
    expect(extractCurrentPollutants(data({ pm2_5: null }), point(9, 100))).toEqual({
      pm25: 50,
      pm10: 80,
    });
  });

  it("uses built-in defaults when neither source has data", () => {
    const result = extractCurrentPollutants(data());
    expect(result.pm25).toBeGreaterThan(0);
    expect(result.pm10).toBeGreaterThan(0);
  });
});

describe("buildCurrentReading", () => {
  it("derives an AQI and band from the pollutant values", () => {
    const reading = buildCurrentReading({
      current: { pm2_5: 120, pm10: 200 },
      hourly: { time: [], pm2_5: [], pm10: [] },
    } as never);
    expect(reading.aqi).toBeGreaterThan(200);
  });
});
