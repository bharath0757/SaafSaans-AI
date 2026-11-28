import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCitySearch } from "@/hooks/useCitySearch";
import { useDeviceLocation } from "@/hooks/useDeviceLocation";

const city = (id: number, name: string) => ({
  id,
  name,
  country: "India",
  latitude: 10,
  longitude: 20,
});
const reply = (results: unknown) => ({ json: async () => ({ results }) });

afterEach(() => {
  vi.unstubAllGlobals();
  Object.defineProperty(navigator, "geolocation", { value: undefined, configurable: true });
});

describe("useCitySearch", () => {
  it("does not search for fewer than two characters and keeps the text", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useCitySearch());
    act(() => result.current.search("p"));
    expect(result.current.query).toBe("p");
    expect(result.current.results).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns matches for a real query", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply([city(1, "Pune")])),
    );
    const { result } = renderHook(() => useCitySearch());
    act(() => result.current.search("pun"));
    expect(result.current.searching).toBe(true);
    await waitFor(() => expect(result.current.results).toHaveLength(1));
    expect(result.current.searching).toBe(false);
  });

  it("encodes the query it sends", async () => {
    const fetchMock = vi.fn(async () => reply([]));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useCitySearch());
    act(() => result.current.search("new delhi&x=1"));
    await waitFor(() => expect(result.current.searching).toBe(false));
    expect(fetchMock).toHaveBeenCalledWith("/api/geocode?q=new%20delhi%26x%3D1");
  });

  it("ignores a slow answer for an old query", async () => {
    let releaseOld: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => {
      releaseOld = resolve;
    });
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => slow)
      .mockImplementationOnce(async () => reply([city(2, "Mumbai")]));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useCitySearch());
    act(() => result.current.search("del"));
    act(() => result.current.search("mum"));
    await waitFor(() => expect(result.current.results[0]?.name).toBe("Mumbai"));
    await act(async () => {
      releaseOld(reply([city(1, "Delhi")]));
      await slow;
    });
    expect(result.current.results[0]?.name).toBe("Mumbai");
  });

  it("returns nothing when the request fails or has no results key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply(undefined)),
    );
    const { result } = renderHook(() => useCitySearch());
    act(() => result.current.search("none"));
    await waitFor(() => expect(result.current.searching).toBe(false));
    expect(result.current.results).toEqual([]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    act(() => result.current.search("fail"));
    await waitFor(() => expect(result.current.searching).toBe(false));
    expect(result.current.results).toEqual([]);
  });

  it("clears the text and suggestions, and drops a pending answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply([city(1, "Pune")])),
    );
    const { result } = renderHook(() => useCitySearch());
    act(() => result.current.search("pun"));
    act(() => result.current.clear());
    await act(async () => undefined);
    expect(result.current).toMatchObject({ query: "", results: [], searching: false });
  });
});

describe("useDeviceLocation", () => {
  const setGeolocation = (getCurrentPosition: Geolocation["getCurrentPosition"] | undefined) =>
    Object.defineProperty(navigator, "geolocation", {
      value: getCurrentPosition && { getCurrentPosition },
      configurable: true,
    });

  it("reports an unsupported browser", () => {
    setGeolocation(undefined);
    const { result } = renderHook(() => useDeviceLocation(vi.fn()));
    act(() => result.current.locate());
    expect(result.current.error).toMatch(/not supported/i);
  });

  it("rounds the position to about 10 km before reporting it", () => {
    setGeolocation((ok: PositionCallback) =>
      ok({ coords: { latitude: 17.4567, longitude: 78.4321 } } as GeolocationPosition),
    );
    const onLocation = vi.fn();
    const { result } = renderHook(() => useDeviceLocation(onLocation));
    act(() => result.current.locate());
    expect(onLocation).toHaveBeenCalledWith({
      name: "Current Location",
      latitude: 17.5,
      longitude: 78.4,
    });
    expect(result.current.error).toBeNull();
  });

  it("explains a refusal, and clears the message on the next attempt", () => {
    let fail = true;
    setGeolocation((ok: PositionCallback, bad: PositionErrorCallback) =>
      fail
        ? bad({} as GeolocationPositionError)
        : ok({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition),
    );
    const { result } = renderHook(() => useDeviceLocation(vi.fn()));
    act(() => result.current.locate());
    expect(result.current.error).toBe("Unable to retrieve location");
    fail = false;
    act(() => result.current.locate());
    expect(result.current.error).toBeNull();
  });
});
