// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { safeFetch } from "@/lib/http";
import { searchCities } from "@/services/geocoding";

vi.mock("@/lib/http", () => ({ safeFetch: vi.fn() }));
const fetchMock = vi.mocked(safeFetch);

const delhi = {
  id: 1,
  name: "Delhi",
  admin1: "Delhi",
  country: "India",
  latitude: 28.6517,
  longitude: 77.2219,
};
const ok = (body: unknown) => ({ status: 200, text: JSON.stringify(body) });

beforeEach(() => fetchMock.mockReset());

describe("searchCities", () => {
  it("returns nothing for a query shorter than two characters, without a network call", async () => {
    expect(await searchCities(" a ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps results, rounds coordinates, and caches repeat searches", async () => {
    fetchMock.mockResolvedValue(ok({ results: [delhi] }));
    const first = await searchCities("Delhi-Cache");
    expect(first).toEqual([{ ...delhi, latitude: 28.7, longitude: 77.2 }]);
    await searchCities("  delhi-cache  ");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns an empty list when the provider has no matches", async () => {
    fetchMock.mockResolvedValue(ok({}));
    expect(await searchCities("nowhereville")).toEqual([]);
  });

  it("raises a 502 when the provider status is not 200", async () => {
    fetchMock.mockResolvedValue({ status: 500, text: "" });
    await expect(searchCities("failtown")).rejects.toMatchObject({
      status: 502,
      message: "Failed to search cities",
    });
  });

  it("wraps malformed provider data in a generic error", async () => {
    fetchMock.mockResolvedValue({ status: 200, text: "not json" });
    await expect(searchCities("brokenville")).rejects.toMatchObject({
      status: 502,
      message: "Failed to communicate with geocoding service",
    });
  });
});
