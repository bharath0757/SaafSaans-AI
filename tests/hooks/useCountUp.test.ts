import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCountUp } from "@/hooks/useCountUp";

const stubMotion = (reduce: boolean | "unsupported") => {
  if (reduce === "unsupported") {
    vi.stubGlobal("matchMedia", undefined);
    return;
  }
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce, media: query }));
};

describe("useCountUp when animation is not wanted", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns the target at once when matchMedia is unavailable", () => {
    stubMotion("unsupported");
    const { result } = renderHook(() => useCountUp(312));
    expect(result.current).toBe(312);
  });

  it("returns the target at once when reduced motion is requested", () => {
    stubMotion(true);
    const { result, rerender } = renderHook(({ n }) => useCountUp(n), { initialProps: { n: 120 } });
    expect(result.current).toBe(120);
    rerender({ n: 340 });
    expect(result.current).toBe(340);
  });
});

describe("useCountUp animating", () => {
  beforeEach(() => {
    stubMotion(false);
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const run = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it("starts at zero, passes through intermediate values, and lands on the target", () => {
    const { result } = renderHook(() => useCountUp(300, 1000));
    expect(result.current).toBe(0);
    run(500);
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(300);
    run(700);
    expect(result.current).toBe(300);
  });

  it("never overshoots the target", () => {
    const { result } = renderHook(() => useCountUp(250, 400));
    for (let i = 0; i < 10; i += 1) {
      run(100);
      expect(result.current).toBeLessThanOrEqual(250);
    }
    expect(result.current).toBe(250);
  });

  it("counts down from the current value when the target falls", () => {
    const { result, rerender } = renderHook(({ n }) => useCountUp(n, 400), {
      initialProps: { n: 300 },
    });
    run(500);
    expect(result.current).toBe(300);
    rerender({ n: 100 });
    run(200);
    expect(result.current).toBeLessThan(300);
    expect(result.current).toBeGreaterThanOrEqual(100);
    run(400);
    expect(result.current).toBe(100);
  });

  it("stops animating when unmounted", () => {
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    const { unmount } = renderHook(() => useCountUp(300, 1000));
    unmount();
    expect(cancel).toHaveBeenCalled();
  });
});
