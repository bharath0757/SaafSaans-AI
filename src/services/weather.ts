/**
 * Current weather from Open-Meteo (temperature, humidity, wind) for the reading card.
 * Weather is a nice-to-have: any failure returns null and never blocks air quality.
 */

import { z } from "zod";
import { TtlCache } from "@/lib/cache";
import { safeFetch } from "@/lib/http";
import { logger } from "@/lib/logger";
import { roundCoordinate } from "./air-quality/transform";
import type { WeatherSummary } from "./air-quality/types";

const forecastSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
  }),
});

const HTTP_STATUS_OK = 200;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const CACHE_TTL_MINUTES = 10;
const CACHE_STALE_MINUTES = 60;
const CACHE_TTL_MS = CACHE_TTL_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;
const CACHE_STALE_MS = CACHE_STALE_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;

const cache = new TtlCache<WeatherSummary>(CACHE_TTL_MS, CACHE_STALE_MS);

/** Parse an Open-Meteo forecast body into a rounded weather summary, or null if it is not valid. */
export function parseWeather(body: unknown): WeatherSummary | null {
  const parsed = forecastSchema.safeParse(body);
  if (!parsed.success) return null;
  const { temperature_2m, relative_humidity_2m, wind_speed_10m } = parsed.data.current;
  return {
    temperatureC: Math.round(temperature_2m),
    humidityPct: Math.round(relative_humidity_2m),
    windKmh: Math.round(wind_speed_10m),
  };
}

/** Ask Open-Meteo for the current weather. Any failure (network, status, bad body) gives null. */
async function fetchWeather(lat: number, lon: number): Promise<WeatherSummary | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=auto`;
  try {
    const { text, status } = await safeFetch(url);
    return status === HTTP_STATUS_OK ? parseWeather(JSON.parse(text)) : null;
  } catch (error) {
    logger.warn("weather_unavailable", { error });
    return null;
  }
}

/**
 * Current weather for a place, cached for ten minutes. Serves the last good reading if the
 * refresh fails, and returns null when there is none.
 */
export async function getWeather(rawLat: number, rawLon: number): Promise<WeatherSummary | null> {
  const lat = roundCoordinate(rawLat);
  const lon = roundCoordinate(rawLon);
  const key = `wx:${lat}:${lon}`;
  const cached = cache.get(key);
  if (cached && !cached.isStale) return cached.value;

  const fresh = await fetchWeather(lat, lon);
  if (fresh) cache.set(key, fresh);
  return fresh ?? cached?.value ?? null;
}
