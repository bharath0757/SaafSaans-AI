import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDashboardData } from "@/hooks/useDashboardData";
import { DEFAULT_LOCATION, DEFAULT_PROFILE } from "@/components/onboarding/types";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

const ok = (body: unknown) => ({ ok: true, json: async () => body });
const fail = (status = 500) => ({
  ok: false,
  status,
  json: async () => ({ error: { message: "bad" } }),
});

const stubFetch = (aq: unknown, plan: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => (url.startsWith("/api/air-quality") ? aq : plan)),
  );
const mount = () => renderHook(() => useDashboardData(DEFAULT_LOCATION, DEFAULT_PROFILE));

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useDashboardData resilience", () => {
  it("loads air quality and the plan, then caches both for offline use", async () => {
    stubFetch(ok(airQualityFixture), ok(planResponseFixture));
    const { result } = mount();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.airQuality?.current.aqi).toBe(airQualityFixture.current.aqi);
    expect(localStorage.getItem("saafsaans_cached_aq")).not.toBeNull();
  });

  it("falls back to cached data, marked stale, when the network fails", async () => {
    localStorage.setItem("saafsaans_cached_aq", JSON.stringify(airQualityFixture));
    localStorage.setItem("saafsaans_cached_plan", JSON.stringify(planResponseFixture));
    stubFetch(fail(503), fail(503));
    const { result } = mount();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.airQuality?.isStale).toBe(true);
    expect(result.current.planData).not.toBeNull();
  });

  it("reports an error when the network fails and nothing is cached", async () => {
    stubFetch(fail(503), fail(503));
    const { result } = mount();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.airQuality).toBeNull();
    expect(result.current.error).toBeTruthy();
  });

  it("ignores unreadable cache entries instead of crashing", async () => {
    localStorage.setItem("saafsaans_cached_aq", "{broken");
    localStorage.setItem("saafsaans_cached_plan", "{broken");
    stubFetch(fail(500), fail(500));
    const { result } = mount();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.airQuality).toBeNull();
  });

  it("still works when storage is full or blocked", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    stubFetch(ok(airQualityFixture), ok(planResponseFixture));
    const { result } = mount();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.airQuality).not.toBeNull();
  });

  it("reloads when refetch is called", async () => {
    stubFetch(ok(airQualityFixture), ok(planResponseFixture));
    const { result } = mount();
    await waitFor(() => expect(result.current.loading).toBe(false));
    const calls = vi.mocked(fetch).mock.calls.length;
    act(() => result.current.refetch());
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(calls));
  });
});
