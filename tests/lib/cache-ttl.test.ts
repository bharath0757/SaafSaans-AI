import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TtlCache } from "@/lib/cache";

beforeEach(() => vi.useFakeTimers({ now: 0 }));
afterEach(() => vi.useRealTimers());

describe("TtlCache", () => {
  it("serves fresh values, then stale values, then nothing", () => {
    const cache = new TtlCache<string>(1000, 5000);
    cache.set("k", "v");
    expect(cache.get("k")).toEqual({ value: "v", isStale: false });
    vi.setSystemTime(2000);
    expect(cache.get("k")).toEqual({ value: "v", isStale: true });
    vi.setSystemTime(6000);
    expect(cache.get("k")).toBeNull();
    expect(cache.size()).toBe(0);
  });

  it("returns null for an unknown key", () => {
    expect(new TtlCache<string>().get("missing")).toBeNull();
  });

  it("supports delete and clear", () => {
    const cache = new TtlCache<number>();
    cache.set("a", 1);
    cache.set("b", 2);
    cache.delete("a");
    expect(cache.get("a")).toBeNull();
    cache.clear();
    expect(cache.size()).toBe(0);
  });

  it("evicts the oldest entry when full", () => {
    const cache = new TtlCache<number>();
    for (let i = 0; i < 500; i += 1) cache.set(`k${i}`, i);
    cache.set("newest", 1);
    expect(cache.size()).toBe(500);
    expect(cache.get("k0")).toBeNull();
    expect(cache.get("newest")?.value).toBe(1);
  });
});
