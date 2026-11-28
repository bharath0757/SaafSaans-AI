// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAirQuality } from "@/app/api/air-quality/route";
import { POST as postChat } from "@/app/api/chat/route";
import { GET as getGeocode } from "@/app/api/geocode/route";
import { POST as postPlan } from "@/app/api/plan/route";
import { getOutOfScopeReply } from "@/domain/scope-guard";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { apiRateLimiter } from "@/lib/rate-limit";
import * as airQualityService from "@/services/air-quality";
import * as geocodingService from "@/services/geocoding";
import * as weatherService from "@/services/weather";
import { setCustomLlmProvider } from "@/services/llm/provider";

vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  apiRateLimiter: { check: vi.fn() },
}));
vi.mock("@/services/air-quality", () => ({ getAirQuality: vi.fn() }));
vi.mock("@/services/geocoding", () => ({ searchCities: vi.fn() }));
vi.mock("@/services/weather", () => ({ getWeather: vi.fn() }));

const limiter = vi.mocked(apiRateLimiter.check);
const allow = () => limiter.mockReturnValue({ allowed: true, remaining: 59, resetAt: 0 });
const post = (url: string, body: unknown) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const get = (url: string) => new Request(`http://localhost${url}`);
const errorCode = async (response: Response) => (await response.json()).error.code;

beforeEach(() => {
  allow();
  vi.mocked(weatherService.getWeather).mockResolvedValue(null);
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  setCustomLlmProvider(null);
  vi.clearAllMocks();
});

describe("rate limiting on every route", () => {
  it.each([
    ["GET /api/air-quality", () => getAirQuality(get("/api/air-quality?lat=1&lon=1"))],
    ["GET /api/geocode", () => getGeocode(get("/api/geocode?q=delhi"))],
    ["POST /api/plan", () => postPlan(post("/api/plan", { aqi: 100 }))],
    ["POST /api/chat", () => postChat(post("/api/chat", { messages: [] }))],
  ])("%s answers 429 once the limit is reached", async (_name, call) => {
    limiter.mockReturnValue({ allowed: false, remaining: 0, resetAt: 0 });
    const response = await call();
    expect(response.status).toBe(429);
    expect(await errorCode(response)).toBe("RATE_LIMITED");
  });
});

describe("POST /api/plan errors", () => {
  it("400s on invalid JSON", async () => {
    expect((await postPlan(post("/api/plan", "{bad"))).status).toBe(400);
  });

  it("400s when AQI is out of range", async () => {
    expect((await postPlan(post("/api/plan", { aqi: 900 }))).status).toBe(400);
  });

  it("hides provider failures behind a generic 500 and logs them", async () => {
    setCustomLlmProvider({
      id: "mock",
      generatePlan: async () => {
        throw new Error("provider exploded");
      },
      streamChat: async function* () {},
    });
    const response = await postPlan(post("/api/plan", { aqi: 250 }));
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("provider exploded");
    expect(logger.error).toHaveBeenCalledWith("api_plan_error", expect.any(Object));
  });

  it("sends the remaining quota and disables caching on success", async () => {
    const response = await postPlan(post("/api/plan", { aqi: 250 }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-RateLimit-Remaining")).toBe("59");
  });
});

describe("POST /api/chat", () => {
  const ask = (content: string) =>
    postChat(post("/api/chat", { messages: [{ role: "user", content }] }));

  it("400s on invalid JSON, empty lists, oversized messages and too many messages", async () => {
    expect((await postChat(post("/api/chat", "{bad"))).status).toBe(400);
    expect((await postChat(post("/api/chat", { messages: [] }))).status).toBe(400);
    expect((await ask("x".repeat(2001))).status).toBe(400);
    const many = Array.from({ length: 21 }, () => ({ role: "user", content: "air" }));
    expect((await postChat(post("/api/chat", { messages: many }))).status).toBe(400);
  });

  it("answers an out-of-scope question with the scope reply and never calls the model", async () => {
    const streamChat = vi.fn(async function* () {
      yield "should not appear";
    });
    setCustomLlmProvider({ id: "mock", generatePlan: vi.fn(), streamChat });
    const response = await ask("Write a Python script to scrape a website");
    expect(await response.text()).toBe(getOutOfScopeReply());
    expect(streamChat).not.toHaveBeenCalled();
  });

  it("streams the provider reply for an in-scope question", async () => {
    setCustomLlmProvider({
      id: "mock",
      generatePlan: vi.fn(),
      streamChat: async function* () {
        yield "Wear ";
        yield "an N95.";
      },
    });
    const response = await ask("Should I wear a mask in this smog?");
    expect(await response.text()).toBe("Wear an N95.");
    expect(response.headers.get("X-RateLimit-Remaining")).toBe("59");
  });

  it("errors the stream and logs when the provider fails mid-reply", async () => {
    setCustomLlmProvider({
      id: "mock",
      generatePlan: vi.fn(),
      streamChat: async function* () {
        yield "partial";
        throw new Error("model dropped");
      },
    });
    const response = await ask("Is the AQI safe for a walk?");
    await expect(response.text()).rejects.toThrow("model dropped");
    expect(logger.error).toHaveBeenCalledWith("chat_stream_error", expect.any(Object));
  });
});

describe("GET /api/air-quality", () => {
  const summary = { isStale: false, current: { aqi: 120 } } as never;

  it.each(["", "?lat=91&lon=0", "?lat=0&lon=181", "?lat=abc&lon=1"])(
    "400s for %j",
    async (query) => {
      expect((await getAirQuality(get(`/api/air-quality${query}`))).status).toBe(400);
    },
  );

  it("adds the current weather to the response when it is available", async () => {
    vi.mocked(airQualityService.getAirQuality).mockResolvedValue(summary);
    const weather = { temperatureC: 23, humidityPct: 71, windKmh: 4 };
    vi.mocked(weatherService.getWeather).mockResolvedValue(weather);
    const response = await getAirQuality(get("/api/air-quality?lat=17.4&lon=78.5"));
    expect((await response.json()).weather).toEqual(weather);
  });

  it("still answers, with weather null, when weather is unavailable", async () => {
    vi.mocked(airQualityService.getAirQuality).mockResolvedValue(summary);
    const response = await getAirQuality(get("/api/air-quality?lat=17.4&lon=78.5"));
    expect(response.status).toBe(200);
    expect((await response.json()).weather).toBeNull();
  });

  it("asks for weather at the same place as air quality", async () => {
    vi.mocked(airQualityService.getAirQuality).mockResolvedValue(summary);
    await getAirQuality(get("/api/air-quality?lat=17.4&lon=78.5"));
    expect(weatherService.getWeather).toHaveBeenCalledWith(17.4, 78.5);
  });

  it("marks fresh data as cacheable", async () => {
    vi.mocked(airQualityService.getAirQuality).mockResolvedValue(summary);
    const response = await getAirQuality(get("/api/air-quality?lat=17.4&lon=78.5"));
    expect(response.headers.get("Cache-Control")).toContain("max-age=600");
  });

  it("marks stale data as not cacheable", async () => {
    vi.mocked(airQualityService.getAirQuality).mockResolvedValue({ isStale: true } as never);
    const response = await getAirQuality(get("/api/air-quality?lat=17.4&lon=78.5"));
    expect(response.headers.get("Cache-Control")).toBe("no-cache");
  });

  it("passes upstream AppErrors through and hides unexpected ones", async () => {
    vi.mocked(airQualityService.getAirQuality).mockRejectedValueOnce(
      new AppError("UPSTREAM", "down", 502),
    );
    expect((await getAirQuality(get("/api/air-quality?lat=1&lon=1"))).status).toBe(502);
    vi.mocked(airQualityService.getAirQuality).mockRejectedValueOnce(new Error("boom"));
    expect((await getAirQuality(get("/api/air-quality?lat=1&lon=1"))).status).toBe(500);
  });
});

describe("GET /api/geocode", () => {
  it("400s for missing and over-long queries", async () => {
    expect((await getGeocode(get("/api/geocode"))).status).toBe(400);
    expect((await getGeocode(get(`/api/geocode?q=${"a".repeat(61)}`))).status).toBe(400);
  });

  it("caches successful searches for a day", async () => {
    vi.mocked(geocodingService.searchCities).mockResolvedValue([]);
    const response = await getGeocode(get("/api/geocode?q=pune"));
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400");
  });

  it("maps unexpected failures to a generic 500", async () => {
    vi.mocked(geocodingService.searchCities).mockRejectedValue(new Error("boom"));
    expect((await getGeocode(get("/api/geocode?q=pune"))).status).toBe(500);
  });
});
