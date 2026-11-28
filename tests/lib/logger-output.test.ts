import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { logger, redact } from "@/lib/logger";

describe("redact", () => {
  it("masks secret keys and health fields at any depth", () => {
    expect(
      redact({ apiKey: "x", nested: { token: "y", hasRespiratoryCondition: true, ok: 1 } }),
    ).toEqual({
      apiKey: "[REDACTED]",
      nested: { token: "[REDACTED]", hasRespiratoryCondition: "[REDACTED]", ok: 1 },
    });
  });

  it("masks secret-looking string values and walks arrays", () => {
    expect(redact(["sk-live-abcdefgh", "hello"])).toEqual(["[REDACTED]", "hello"]);
  });

  it("passes primitives, null and undefined through", () => {
    expect(redact(null)).toBeNull();
    expect(redact(undefined)).toBeUndefined();
    expect(redact(42)).toBe(42);
    expect(redact("short")).toBe("short");
  });
});

describe("logger output", () => {
  beforeEach(() => {
    vi.stubEnv("LOG_LEVEL", "debug");
    resetEnvCache();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetEnvCache();
    vi.restoreAllMocks();
  });

  it("routes each level to the matching console method as one JSON line", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logger.debug("d");
    logger.info("i", { route: "/api/plan", apiKey: "secret" });
    logger.warn("w");
    logger.error("e");
    expect(info).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(info.mock.calls[1]?.[0]));
    expect(line).toMatchObject({
      level: "info",
      message: "i",
      meta: { route: "/api/plan", apiKey: "[REDACTED]" },
    });
  });

  it("drops entries below the configured level", () => {
    vi.stubEnv("LOG_LEVEL", "error");
    resetEnvCache();
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    logger.info("i");
    logger.warn("w");
    expect(info).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("falls back to hiding only debug when the environment is invalid", () => {
    vi.stubEnv("LOG_LEVEL", "verbose");
    resetEnvCache();
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    logger.debug("hidden");
    logger.info("shown");
    expect(info).toHaveBeenCalledTimes(1);
  });
});
