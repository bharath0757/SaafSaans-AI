import { useEffect, useRef, useState } from "react";

const DEFAULT_DURATION_MS = 1200;

/** True when animation should be skipped: reduced motion requested, or no matchMedia (SSR, tests). */
function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Ease-out cubic: fast start, gentle landing. */
const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

/**
 * Count from the previous value up (or down) to `target`.
 * Returns `target` immediately when the visitor prefers reduced motion. Use the result for
 * decorative display only and keep the real value available to assistive technology.
 */
export function useCountUp(target: number, durationMs: number = DEFAULT_DURATION_MS): number {
  const [value, setValue] = useState(0);
  const latest = useRef(0);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (reduced) return undefined;
    const from = latest.current;
    let start: number | null = null;
    let frame = 0;

    const tick = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / durationMs);
      latest.current = Math.round(from + (target - from) * easeOut(progress));
      setValue(latest.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, reduced]);

  return reduced ? target : value;
}
