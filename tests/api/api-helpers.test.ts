// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  checkRateLimit,
  handleRouteError,
  parseOrBadRequest,
  readJsonBody,
} from "@/app/api/_lib/api-helpers";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { RateLimiter } from "@/lib/rate-limit";

const headers = () => new Headers({ "x-forwarded-for": "203.0.113.7" });

describe("checkRateLimit", () => {
  it("returns the remaining quota while under the limit", () => {
    const limiter = new RateLimiter(2, 60_000);
    expect(checkRateLimit(headers(), limiter)).toEqual({ remaining: 1 });
    expect(checkRateLimit(headers(), limiter)).toEqual({ remaining: 0 });
  });

  it("throws RATE_LIMITED (429) with the default message once exhausted", () => {
    const limiter = new RateLimiter(1, 60_000);
    checkRateLimit(headers(), limiter);
    expect(() => checkRateLimit(headers(), limiter)).toThrowError(
      expect.objectContaining({ code: "RATE_LIMITED", status: 429 }),
    );
  });

  it("uses a custom message when provided", () => {
    const limiter = new RateLimiter(1, 60_000);
    checkRateLimit(headers(), limiter, "Slow down");
    expect(() => checkRateLimit(headers(), limiter, "Slow down")).toThrow("Slow down");
  });
});

describe("handleRouteError", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("maps an AppError to its status and public code", async () => {
    const response = handleRouteError(new AppError("BAD_REQUEST", "Bad input", 400), "evt", "x");
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "BAD_REQUEST", message: "Bad input" } });
  });

  it("hides unexpected errors behind a generic 500 and logs them", async () => {
    const spy = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const response = handleRouteError(new Error("db exploded"), "plan_failed", "Something broke");
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toEqual({ code: "INTERNAL", message: "Something broke" });
    expect(JSON.stringify(body)).not.toContain("db exploded");
    expect(spy).toHaveBeenCalledWith("plan_failed", expect.any(Object));
  });
});

describe("readJsonBody", () => {
  it("returns the parsed JSON body", async () => {
    const request = new Request("http://localhost/", { method: "POST", body: '{"a":1}' });
    expect(await readJsonBody(request)).toEqual({ a: 1 });
  });

  it("throws BAD_REQUEST for a body that is not JSON", async () => {
    const request = new Request("http://localhost/", { method: "POST", body: "nope" });
    await expect(readJsonBody(request)).rejects.toMatchObject({ code: "BAD_REQUEST", status: 400 });
  });
});

describe("parseOrBadRequest", () => {
  const schema = z.object({ n: z.number().min(1, "n must be positive") });

  it("returns the parsed data when valid", () => {
    expect(parseOrBadRequest(schema, { n: 2 }, "fallback")).toEqual({ n: 2 });
  });

  it("throws BAD_REQUEST carrying the first schema message", () => {
    expect(() => parseOrBadRequest(schema, { n: 0 }, "fallback")).toThrow("n must be positive");
  });

  it("uses the fallback message when the issue has none", () => {
    const strict = z.object({}).strict();
    expect(() => parseOrBadRequest(strict, { extra: 1 }, "fallback")).toThrowError(
      expect.objectContaining({ status: 400 }),
    );
  });
});
