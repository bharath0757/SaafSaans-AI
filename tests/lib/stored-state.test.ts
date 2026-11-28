import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { DEFAULT_HOUSEHOLD, householdProfileSchema } from "@/domain/household-profile";
import { STORAGE_KEYS, readStored, userLocationSchema, writeStored } from "@/lib/stored-state";

const DELHI = { name: "Delhi", latitude: 28.6, longitude: 77.2 };
const KEY = "test-key";

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("readStored", () => {
  it("returns a saved value that matches the schema", () => {
    localStorage.setItem(KEY, JSON.stringify({ name: "Pune", latitude: 18.5, longitude: 73.9 }));
    expect(readStored(KEY, userLocationSchema, DELHI).name).toBe("Pune");
  });

  it("returns the fallback when nothing is saved", () => {
    expect(readStored(KEY, userLocationSchema, DELHI)).toBe(DELHI);
  });

  it.each([
    ["is not JSON", "{broken"],
    ["has the wrong shape", JSON.stringify({ name: "X" })],
    ["has out-of-range coordinates", JSON.stringify({ name: "X", latitude: 999, longitude: 0 })],
    ["has an empty name", JSON.stringify({ name: "", latitude: 1, longitude: 1 })],
  ])("returns the fallback when the saved text %s", (_label, raw) => {
    localStorage.setItem(KEY, raw);
    expect(readStored(KEY, userLocationSchema, DELHI)).toBe(DELHI);
  });

  it("returns the fallback when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(readStored(KEY, userLocationSchema, DELHI)).toBe(DELHI);
  });

  it("returns the fallback outside a browser", () => {
    vi.stubGlobal("window", undefined);
    expect(readStored(KEY, z.string(), "fallback")).toBe("fallback");
  });

  it("fills in missing profile fields with safe defaults", () => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify({ hasChildren: true }));
    const profile = readStored(STORAGE_KEYS.profile, householdProfileSchema, DEFAULT_HOUSEHOLD);
    expect(profile).toEqual({ ...DEFAULT_HOUSEHOLD, hasChildren: true });
  });
});

describe("writeStored", () => {
  it("saves JSON that readStored can read back", () => {
    writeStored(KEY, DELHI);
    expect(readStored(KEY, userLocationSchema, { ...DELHI, name: "other" })).toEqual(DELHI);
  });

  it("does nothing, and does not throw, when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(() => writeStored(KEY, DELHI)).not.toThrow();
  });
});

describe("householdProfileSchema", () => {
  it("gives a complete default profile for an empty object", () => {
    expect(householdProfileSchema.parse({})).toEqual(DEFAULT_HOUSEHOLD);
  });

  it.each([
    ["an unknown commute mode", { commuteMode: "rocket" }],
    ["a commute over 100 km", { commuteDistanceKm: 101 }],
    ["a negative commute", { commuteDistanceKm: -1 }],
    ["an unknown fuel", { cookingFuel: "coal" }],
  ])("rejects %s", (_label, input) => {
    expect(householdProfileSchema.safeParse(input).success).toBe(false);
  });
});
