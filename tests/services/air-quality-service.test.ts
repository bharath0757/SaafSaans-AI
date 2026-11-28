// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { safeFetch } from "@/lib/http";
import { getAirQuality } from "@/services/air-quality";

vi.mock("@/lib/http", () => ({ safeFetch: vi.fn() }));
const fetchMock = vi.mocked(safeFetch);

const payload = {
  latitude: 1,
  longitude: 1,
  current: { time: "2026-11-19T14:00", pm2_5: 180, pm10: 280 },
  hourly: {
    time: ["2026-11-19T12:00", "2026-11-19T13:00", "2026-11-19T14:00"],
    pm2_5: [150, 120, 110],
    pm10: [250, 210, 190],
  },
};
const ok = (body: unknown = payload) => ({ status: 200, text: JSON.stringify(body) });
let nextLat = 0;
/** A coordinate pair no earlier test has used, so the module cache cannot interfere. */
const freshCoords = (): [number, number] => [(nextLat += 1), 77];

beforeEach(() => {
  fetchMock.mockReset();
  vi.useFakeTimers({ now: new Date("2026-11-19T10:00:00Z") });
});
afterEach(() => vi.useRealTimers());

describe("getAirQuality", () => {
  it("returns a summary and serves repeat requests from the cache", async () => {
    fetchMock.mockResolvedValue(ok());
    const [lat, lon] = freshCoords();
    const first = await getAirQuality(lat, lon);
    const second = await getAirQuality(lat, lon);
    expect(first.isStale).toBe(false);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("treats nearby coordinates as the same cache entry", async () => {
    fetchMock.mockResolvedValue(ok());
    const [lat, lon] = freshCoords();
    await getAirQuality(lat + 0.01, lon);
    await getAirQuality(lat - 0.01, lon);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("raises a 502 AppError when the upstream status is not 200", async () => {
    fetchMock.mockResolvedValue({ status: 503, text: "" });
    await expect(getAirQuality(...freshCoords())).rejects.toMatchObject({
      code: "UPSTREAM",
      status: 502,
      message: "Open-Meteo returned status 503",
    });
  });

  it.each([
    ["a body that is not JSON", { status: 200, text: "<html>" }],
    ["JSON that does not match the schema", ok({ hello: "world" })],
  ])("wraps %s in a generic upstream error", async (_label, response) => {
    fetchMock.mockResolvedValue(response);
    const error = await getAirQuality(...freshCoords()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 502, message: "Failed to retrieve air quality data" });
  });

  it("serves the last good reading, marked stale, when the refresh fails", async () => {
    const [lat, lon] = freshCoords();
    fetchMock.mockResolvedValueOnce(ok());
    await getAirQuality(lat, lon);
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    expect((await getAirQuality(lat, lon)).isStale).toBe(true);
  });
});
