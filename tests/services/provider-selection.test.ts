import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { getLlmProvider, setCustomLlmProvider } from "@/services/llm/provider";

const select = (env: Record<string, string>) => {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  resetEnvCache();
  return getLlmProvider().id;
};

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  resetEnvCache();
});
afterEach(() => {
  setCustomLlmProvider(null);
  vi.unstubAllEnvs();
  resetEnvCache();
});

describe("getLlmProvider", () => {
  it("uses the rule-based planner when no key is configured", () => {
    expect(getLlmProvider().id).toBe("rule-based");
  });

  it("selects Gemini when only a Gemini key exists", () => {
    expect(select({ GEMINI_API_KEY: "g" })).toBe("gemini");
  });

  it("selects Anthropic when only an Anthropic key exists", () => {
    expect(select({ ANTHROPIC_API_KEY: "a" })).toBe("anthropic");
  });

  it("prefers Gemini when both keys exist", () => {
    expect(select({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "a" })).toBe("gemini");
  });

  it("lets tests override the provider and then restores the default", () => {
    setCustomLlmProvider({ id: "mock", generatePlan: vi.fn(), streamChat: vi.fn() });
    expect(getLlmProvider().id).toBe("mock");
    setCustomLlmProvider(null);
    expect(getLlmProvider().id).toBe("rule-based");
  });
});
