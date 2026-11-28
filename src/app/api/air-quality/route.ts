/**
 * GET /api/air-quality?lat={lat}&lon={lon}
 * Returns current and 24-hour forecasted National AQI for rounded coordinates.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRateLimiter } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { getAirQuality } from "@/services/air-quality";
import { getWeather } from "@/services/weather";
import { checkRateLimit, handleRouteError } from "../_lib/api-helpers";

export const dynamic = "force-dynamic";

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

/** A coordinate from the query string. A missing or empty value is invalid, not 0. */
const coordinate = (limit: number) =>
  z.preprocess(
    (value) => (value === null || value === "" ? undefined : value),
    z.coerce.number().min(-limit).max(limit),
  );

const querySchema = z.object({
  lat: coordinate(MAX_LATITUDE),
  lon: coordinate(MAX_LONGITUDE),
});

/**
 * GET /api/air-quality?lat&lon: current and hourly air quality for a location.
 * Rate limited, validated, and cacheable only while the data is fresh.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const { remaining } = checkRateLimit(request.headers, apiRateLimiter);
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      lat: searchParams.get("lat"),
      lon: searchParams.get("lon"),
    });
    if (!parsed.success) {
      throw new AppError("BAD_REQUEST", "Invalid latitude or longitude parameters", 400);
    }
    const { lat, lon } = parsed.data;
    // Weather is optional: getWeather returns null on any failure, so it can never fail the request.
    const [airQuality, weather] = await Promise.all([
      getAirQuality(lat, lon),
      getWeather(lat, lon),
    ]);
    const summary = { ...airQuality, weather };
    return NextResponse.json(summary, {
      status: 200,
      headers: {
        "Cache-Control": summary.isStale
          ? "no-cache"
          : "public, max-age=600, stale-while-revalidate=3600",
        "X-RateLimit-Remaining": String(remaining),
      },
    });
  } catch (error) {
    return handleRouteError(error, "api_air_quality_error", "Failed to retrieve air quality");
  }
}
