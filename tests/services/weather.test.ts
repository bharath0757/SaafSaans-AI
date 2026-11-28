// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { safeFetch } from "@/lib/http";
import { logger } from "@/lib/logger";
import { getWeather, parseWeather } from "@/services/weather";

vi.mock("@/lib/http", () => ({ safeFetch: vi.fn() }));
const fetchMock = vi.mocked(safeFetch);

const body = (overrides: Record<string, number> = {}) => ({
  current: { temperature_2m: 22.6, relative_humidity_2m: 71.2, wind_speed_10m: 3.6, ...overrides },
});
const ok = (payload: unknown = body()) => ({ status: 200, text: JSON.stringify(payload) });
let nextLat = 100;
/** Coordinates no earlier test used, so the module cache cannot interfere. */
const freshCoords = (): [number, number] => [(nextLat += 1) / 10, 77];

beforeEach(() => {
  fetchMock.mockReset();
  vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  vi.useFakeTimers({ now: new Date("2026-11-19T10:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("parseWeather", () => {
  it("rounds temperature, humidity and wind to whole numbers", () => {
    expect(parseWeather(body())).toEqual({ temperatureC: 23, humidityPct: 71, windKmh: 4 });
  });

  it.each([
    ["an empty object", {}],
    ["a missing field", { current: { temperature_2m: 20 } }],
    [
      "a non-numeric field",
      { current: { temperature_2m: "hot", relative_humidity_2m: 1, wind_speed_10m: 1 } },
    ],
    ["null", null],
  ])("returns null for %s", (_label, input) => {
    expect(parseWeather(input)).toBeNull();
  });
});

describe("getWeather", () => {
  it("fetches the forecast host with the rounded coordinates", async () => {
    fetchMock.mockResolvedValue(ok());
    await getWeather(...freshCoords());
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("https://api.open-meteo.com/v1/forecast?");
    expect(url).toContain("current=temperature_2m,relative_humidity_2m,wind_speed_10m");
  });

  it("returns the summary and serves repeats from the cache", async () => {
    fetchMock.mockResolvedValue(ok());
    const [lat, lon] = freshCoords();
    const first = await getWeather(lat, lon);
    const second = await getWeather(lat, lon);
    expect(first).toEqual({ temperatureC: 23, humidityPct: 71, windKmh: 4 });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("treats nearby coordinates as the same place", async () => {
    fetchMock.mockResolvedValue(ok());
    const [lat, lon] = freshCoords();
    await getWeather(lat + 0.01, lon);
    await getWeather(lat - 0.01, lon);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a non-200 status", { status: 503, text: "" }],
    ["a body that is not JSON", { status: 200, text: "<html>" }],
    ["JSON that does not match", ok({ nothing: 1 })],
  ])("returns null instead of failing for %s", async (_label, response) => {
    fetchMock.mockResolvedValue(response);
    expect(await getWeather(...freshCoords())).toBeNull();
  });

  it("returns null and logs when the request throws", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    expect(await getWeather(...freshCoords())).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith("weather_unavailable", expect.any(Object));
  });

  it("serves the last good reading when a refresh fails", async () => {
    const [lat, lon] = freshCoords();
    fetchMock.mockResolvedValueOnce(ok());
    await getWeather(lat, lon);
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect(await getWeather(lat, lon)).toEqual({ temperatureC: 23, humidityPct: 71, windKmh: 4 });
  });
});
