/**
 * POST /api/plan
 * Generates a tailored daily routine and indoor guidance using the deterministic Impact Engine.
 */

import { NextResponse } from "next/server";
import { apiRateLimiter } from "@/lib/rate-limit";
import { getAqiBand } from "@/domain/aqi";
import { getApplicableActions } from "@/domain/actions";
import { computeImpact } from "@/domain/impact";
import { getLlmProvider } from "@/services/llm/provider";
import {
  checkRateLimit,
  handleRouteError,
  parseOrBadRequest,
  readJsonBody,
} from "../_lib/api-helpers";
import { planRequestSchema, type PlanRequestBody } from "./schema";

export const dynamic = "force-dynamic";

const PM25_SCALER = 0.75;
const MIN_AMBIENT_PM25 = 10;

async function executePlan(data: PlanRequestBody) {
  const { aqi, cityName, profile, bestWindow } = data;
  const band = getAqiBand(aqi);
  const ambientPm25 = data.ambientPm25 ?? Math.max(MIN_AMBIENT_PM25, Math.round(aqi * PM25_SCALER));
  const applicableActions = getApplicableActions(profile, aqi);
  const impact = computeImpact(profile, ambientPm25, applicableActions);
  const provider = getLlmProvider();
  const plan = await provider.generatePlan({
    profile,
    aqi,
    bandLabel: band.label,
    cityName,
    bestWindow,
    impact,
    applicableActions,
  });
  return { plan, impact, appliedActions: applicableActions };
}

/**
 * POST /api/plan: compute the household's impact with the Impact Engine and
 * return a schema-validated personalised plan.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const { remaining } = checkRateLimit(
      request.headers,
      apiRateLimiter,
      "Too many plan requests. Please wait a moment.",
    );
    const body = parseOrBadRequest(
      planRequestSchema,
      await readJsonBody(request),
      "Invalid parameters",
    );
    const result = await executePlan(body);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store", "X-RateLimit-Remaining": String(remaining) },
    });
  } catch (error) {
    return handleRouteError(error, "api_plan_error", "Failed to generate plan");
  }
}
