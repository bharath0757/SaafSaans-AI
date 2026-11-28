/**
 * GET /api/geocode?q={city}
 * Search cities with geocoding, returning coordinates and names.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRateLimiter } from "@/lib/rate-limit";
import { searchCities } from "@/services/geocoding";
import { checkRateLimit, handleRouteError, parseOrBadRequest } from "../_lib/api-helpers";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  q: z.string().trim().min(2, "Search query must be at least 2 characters").max(60),
});

/** GET /api/geocode?q: city suggestions for the location picker. */
export async function GET(request: Request): Promise<Response> {
  try {
    const { remaining } = checkRateLimit(request.headers, apiRateLimiter);
    const { searchParams } = new URL(request.url);
    const { q } = parseOrBadRequest(querySchema, { q: searchParams.get("q") }, "Invalid query");
    const cities = await searchCities(q);
    return NextResponse.json(
      { results: cities },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=86400",
          "X-RateLimit-Remaining": String(remaining),
        },
      },
    );
  } catch (error) {
    return handleRouteError(error, "api_geocode_error", "Failed to search cities");
  }
}
