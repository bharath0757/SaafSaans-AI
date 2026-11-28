/**
 * Air quality data transformation and window calculations.
 */

import { computeAqi } from "@/domain/pollutants";
import { getAqiBand, defaultActionForBand } from "@/domain/aqi";
import {
  type OpenMeteoResponse,
  type HourlyAqiPoint,
  type BestOutdoorWindow,
  type AirQualitySummary,
  type GasKey,
  AIR_QUALITY_ATTRIBUTION,
  GAS_FIELDS,
} from "./types";

const COORDINATE_PRECISION_FACTOR = 10;
const DAYTIME_START_HOUR = 10;
const DAYTIME_END_HOUR = 18;
const WINDOW_DURATION_HOURS = 3;
const MS_PER_HOUR = 3_600_000;
const HOURS_IN_HALF_DAY = 12;
const HOURS_IN_DAY = 24;
const MAX_HOURLY_POINTS = 24;
const DEFAULT_FALLBACK_PM25 = 50;
const DEFAULT_FALLBACK_PM10 = 80;
const DEFAULT_FALLBACK_HOUR = 0;

/**
 * Round latitude or longitude coordinate to 1 decimal place.
 */
export function roundCoordinate(val: number): number {
  return Math.round(val * COORDINATE_PRECISION_FACTOR) / COORDINATE_PRECISION_FACTOR;
}

function parseHourFromIso(iso: string): number {
  const date = new Date(iso);
  const hour = date.getHours();
  return Number.isNaN(hour) ? DEFAULT_FALLBACK_HOUR : hour;
}

/** Format a 0-24 hour as 12-hour time: 0 and 24 are 12 AM, 12 is 12 PM. */
function formatHourLabel(hour: number): string {
  const suffix = hour >= HOURS_IN_HALF_DAY && hour < HOURS_IN_DAY ? "PM" : "AM";
  const clockHour = hour % HOURS_IN_HALF_DAY === 0 ? HOURS_IN_HALF_DAY : hour % HOURS_IN_HALF_DAY;
  return `${clockHour}:00 ${suffix}`;
}

/** Find the cleanest complete three-hour stretch in the daytime forecast. */
export function findBestWindow(points: HourlyAqiPoint[]): BestOutdoorWindow | undefined {
  const daytime = points.filter((p) => p.hour >= DAYTIME_START_HOUR && p.hour <= DAYTIME_END_HOUR);
  let bestWindow: BestOutdoorWindow | undefined;
  let minAqiSum = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= daytime.length - WINDOW_DURATION_HOURS; i++) {
    const first = daytime[i];
    if (!first) continue;
    const startHour = first.hour;
    const startTime = Date.parse(first.time);
    const slice = daytime.slice(i, i + WINDOW_DURATION_HOURS);
    const consecutive = slice.every(
      (point, offset) =>
        point.hour === startHour + offset &&
        Date.parse(point.time) === startTime + offset * MS_PER_HOUR,
    );
    if (!consecutive) continue;

    const sum = slice.reduce((acc, point) => acc + point.aqi, 0);
    if (sum < minAqiSum) {
      minAqiSum = sum;
      const endHour = startHour + WINDOW_DURATION_HOURS;
      bestWindow = {
        startHour,
        endHour,
        label: `${formatHourLabel(startHour)} – ${formatHourLabel(endHour)}`,
        avgAqi: Math.round(sum / WINDOW_DURATION_HOURS),
      };
    }
  }

  return bestWindow;
}

/** Collect the gas readings present for one hour (rounded). Returns undefined when there are none. */
function readGases(data: OpenMeteoResponse, index: number): HourlyAqiPoint["gases"] {
  const gases: Partial<Record<GasKey, number>> = {};
  for (const [key, field] of Object.entries(GAS_FIELDS) as Array<
    [GasKey, (typeof GAS_FIELDS)[GasKey]]
  >) {
    const value = data.hourly[field]?.[index];
    if (value !== null && value !== undefined) gases[key] = Math.round(value);
  }
  return Object.keys(gases).length > 0 ? gases : undefined;
}

/** Convert Open-Meteo hourly arrays into AQI points. */
export function buildHourlyPoints(data: OpenMeteoResponse): HourlyAqiPoint[] {
  const times = data.hourly.time.slice(0, MAX_HOURLY_POINTS);
  const points: HourlyAqiPoint[] = [];

  for (const [i, time] of times.entries()) {
    const pm25 = data.hourly.pm2_5[i] ?? undefined;
    const pm10 = data.hourly.pm10[i] ?? undefined;
    const aqiRes = computeAqi({ pm25, pm10 });
    if (aqiRes.dominant === "none") continue;
    const band = getAqiBand(aqiRes.aqi);

    const gases = readGases(data, i);
    points.push({
      time,
      hour: parseHourFromIso(time),
      pm25: Math.round(pm25 ?? 0),
      pm10: Math.round(pm10 ?? 0),
      aqi: aqiRes.aqi,
      bandKey: band.key,
      ...(gases ? { gases } : {}),
    });
  }

  return points;
}

function resolvePollutantValue(
  direct: number | null | undefined,
  hourly: number | undefined,
  fallback: number,
): number {
  if (direct !== null && direct !== undefined) return direct;
  if (hourly !== undefined) return hourly;
  return fallback;
}

/** Pick the current PM2.5 and PM10, falling back to the first hourly point, then to defaults. */
export function extractCurrentPollutants(
  data: OpenMeteoResponse,
  firstHourly?: HourlyAqiPoint,
): { pm25: number; pm10: number } {
  const pm25 = resolvePollutantValue(data.current?.pm2_5, firstHourly?.pm25, DEFAULT_FALLBACK_PM25);
  const pm10 = resolvePollutantValue(data.current?.pm10, firstHourly?.pm10, DEFAULT_FALLBACK_PM10);
  return { pm25, pm10 };
}

/** Build the current AQI reading, band and action sentence from pollutant values. */
export function buildCurrentReading(data: OpenMeteoResponse, firstHourly?: HourlyAqiPoint) {
  const { pm25, pm10 } = extractCurrentPollutants(data, firstHourly);
  const aqiRes = computeAqi({ pm25, pm10 });
  const band = getAqiBand(aqiRes.aqi);

  return {
    aqi: aqiRes.aqi,
    band,
    pm25: Math.round(pm25),
    pm10: Math.round(pm10),
    dominant: aqiRes.dominant,
    actionSentence: defaultActionForBand(band.key),
    timestamp: data.current?.time ?? new Date().toISOString(),
  };
}

/** Turn an Open-Meteo response into the app's air-quality summary. */
export function processOpenMeteoData(
  data: OpenMeteoResponse,
  lat: number,
  lon: number,
  isStale = false,
): AirQualitySummary {
  const hourly = buildHourlyPoints(data);
  const current = buildCurrentReading(data, hourly[0]);

  return {
    coordinates: { latitude: lat, longitude: lon },
    current,
    hourly,
    bestWindow: findBestWindow(hourly),
    attribution: AIR_QUALITY_ATTRIBUTION,
    isStale,
  };
}
