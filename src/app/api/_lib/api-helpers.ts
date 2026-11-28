import { NextResponse } from "next/server";
import type { z } from "zod";
import { type RateLimiter, clientKeyFromHeaders } from "@/lib/rate-limit";
import { AppError, toErrorResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

/**
 * Enforce the per-client request limit and report the remaining quota.
 * @throws AppError RATE_LIMITED (429) once the client has used its quota.
 */
export function checkRateLimit(
  headers: Headers,
  limiter: RateLimiter,
  message = "Too many requests. Please wait a moment.",
): { remaining: number } {
  const key = clientKeyFromHeaders(headers);
  const limit = limiter.check(key);
  if (!limit.allowed) {
    throw new AppError("RATE_LIMITED", message, 429);
  }
  return { remaining: limit.remaining };
}

/**
 * Convert a thrown error into a JSON error response.
 * An AppError keeps its status and public message; anything else is logged and
 * returned as a generic 500 so internal details never leak.
 */
export function handleRouteError(
  error: unknown,
  logEvent: string,
  fallbackMessage: string,
): Response {
  if (error instanceof AppError) {
    return NextResponse.json(toErrorResponse(error), { status: error.status });
  }
  logger.error(logEvent, { error: String(error) });
  const internal = new AppError("INTERNAL", fallbackMessage, 500);
  return NextResponse.json(toErrorResponse(internal), { status: 500 });
}

/**
 * Read a request body as JSON.
 * @throws AppError BAD_REQUEST (400) when the body is not valid JSON.
 */
export async function readJsonBody(request: Request): Promise<unknown> {
  return request.json().catch(() => {
    throw new AppError("BAD_REQUEST", "Invalid JSON request body", 400);
  });
}

/**
 * Validate a value against a Zod schema.
 * @param fallbackMessage - Public message used when the schema supplies none.
 * @throws AppError BAD_REQUEST (400) with the first validation message.
 */
export function parseOrBadRequest<S extends z.ZodType>(
  schema: S,
  value: unknown,
  fallbackMessage: string,
): z.output<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("BAD_REQUEST", parsed.error.issues[0]?.message ?? fallbackMessage, 400);
  }
  return parsed.data;
}
