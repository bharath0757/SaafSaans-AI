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
  AIR_QUALITY_ATTRIBUTION,
} from "./types";

const COORDINATE_PRECISION_FACTOR = 10;
const DAYTIME_START_HOUR = 10;
const DAYTIME_END_HOUR = 18;
const WINDOW_DURATION_HOURS = 3;
const HOURS_IN_HALF_DAY = 12;
const MS_PER_HOUR = 3_600_000;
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

function formatHourLabel(hour: number): string {
  const displayHour = hour % HOURS_IN_HALF_DAY || HOURS_IN_HALF_DAY;
  const suffix = hour >= HOURS_IN_HALF_DAY ? "PM" : "AM";
  return `${displayHour}:00 ${suffix}`;
}

export function findBestWindow(points: HourlyAqiPoint[]): BestOutdoorWindow | null {
  const daytime = points.filter((p) => p.hour >= DAYTIME_START_HOUR && p.hour <= DAYTIME_END_HOUR);
  let bestWindow: BestOutdoorWindow | null = null;
  let minAqiSum = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= daytime.length - WINDOW_DURATION_HOURS; i++) {
    const first = daytime[i]!;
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

export function buildHourlyPoints(data: OpenMeteoResponse): HourlyAqiPoint[] {
  const count = Math.min(MAX_HOURLY_POINTS, data.hourly.time.length);
  const points: HourlyAqiPoint[] = [];

  for (let i = 0; i < count; i++) {
    const time = data.hourly.time[i] ?? "";
    const pm25 = data.hourly.pm2_5[i] ?? undefined;
    const pm10 = data.hourly.pm10[i] ?? undefined;
    const aqiRes = computeAqi({ pm25, pm10 });
    if (aqiRes.dominant === "none") continue;
    const band = getAqiBand(aqiRes.aqi);

    points.push({
      time,
      hour: parseHourFromIso(time),
      pm25: Math.round(pm25 ?? 0),
      pm10: Math.round(pm10 ?? 0),
      aqi: aqiRes.aqi,
      bandKey: band.key,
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

export function extractCurrentPollutants(
  data: OpenMeteoResponse,
  firstHourly?: HourlyAqiPoint,
): { pm25: number; pm10: number } {
  const pm25 = resolvePollutantValue(data.current?.pm2_5, firstHourly?.pm25, DEFAULT_FALLBACK_PM25);
  const pm10 = resolvePollutantValue(data.current?.pm10, firstHourly?.pm10, DEFAULT_FALLBACK_PM10);
  return { pm25, pm10 };
}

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
