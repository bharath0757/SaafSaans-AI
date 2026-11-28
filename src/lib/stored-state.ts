import { z } from "zod";

/** localStorage keys used by the app. Everything stays on the device. */
export const STORAGE_KEYS = {
  profile: "saafsaans_profile",
  location: "saafsaans_location",
} as const;

/** A saved place. Coordinates are range-checked so a tampered value cannot reach the API. */
export const userLocationSchema = z.object({
  name: z.string().min(1).max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/**
 * Read and validate a saved value. Returns `fallback` when storage is unavailable, the text is
 * not JSON, or the value does not match the schema (for example after an app update).
 */
export function readStored<S extends z.ZodType>(
  key: string,
  schema: S,
  fallback: z.output<S>,
): z.output<S> {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

/** Save a value. Silently does nothing when storage is unavailable or full. */
export function writeStored(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked (private mode) or full; the app works without it.
  }
}
