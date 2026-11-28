// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { logger } from "@/lib/logger";
import { safeFetch } from "@/lib/http";
import { GeminiProvider } from "@/services/llm/gemini";
import { collect, validPlanJson } from "../helpers/llm-fixtures";
import { testPlanInput } from "../helpers/plan-input";

vi.mock("@/lib/http", () => ({ safeFetch: vi.fn() }));
const fetchMock = vi.mocked(safeFetch);
const reply = (text: string) => ({
  status: 200,
  text: JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
});
const messages = [{ role: "user" as const, content: "Is it safe to jog?" }];

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  resetEnvCache();
  fetchMock.mockReset();
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvCache();
  vi.restoreAllMocks();
});

describe("GeminiProvider.generatePlan", () => {
  it("returns the validated plan and tags the provider", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(validPlanJson)));
    const plan = await new GeminiProvider().generatePlan(testPlanInput);
    expect(plan).toMatchObject({ headline: validPlanJson.headline, providerUsed: "gemini" });
  });

  it("sends the key in a header and keeps it out of the URL", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify(validPlanJson)));
    await new GeminiProvider().generatePlan(testPlanInput);
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(url).toContain("https://generativelanguage.googleapis.com/");
    expect(url).not.toContain("test-key");
    expect(options?.headers).toMatchObject({ "x-goog-api-key": "test-key" });
  });

  it("accepts a plan wrapped in a markdown code fence", async () => {
    fetchMock.mockResolvedValue(reply("```json\n" + JSON.stringify(validPlanJson) + "\n```"));
    const plan = await new GeminiProvider().generatePlan(testPlanInput);
    expect(plan.providerUsed).toBe("gemini");
  });

  it.each([
    ["a non-200 status", { status: 500, text: "oops" }],
    ["an unparseable body", { status: 200, text: "not json" }],
    ["an empty candidates array", { status: 200, text: JSON.stringify({ candidates: [] }) }],
    ["a schema-invalid plan", reply(JSON.stringify({ headline: "only a headline" }))],
  ])("falls back to the rule-based planner on %s", async (_label, response) => {
    fetchMock.mockResolvedValue(response);
    const plan = await new GeminiProvider().generatePlan(testPlanInput);
    expect(plan.providerUsed).toBe("rule-based");
  });

  it("falls back and logs when the upstream call throws", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    const plan = await new GeminiProvider().generatePlan(testPlanInput);
    expect(plan.providerUsed).toBe("rule-based");
    expect(logger.error).toHaveBeenCalledWith("gemini_call_error", expect.any(Object));
  });

  it("never calls the network without an API key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    resetEnvCache();
    const plan = await new GeminiProvider().generatePlan(testPlanInput);
    expect(plan.providerUsed).toBe("rule-based");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GeminiProvider.streamChat", () => {
  it("streams the model reply word by word", async () => {
    fetchMock.mockResolvedValue(reply("Wait until the afternoon window"));
    const text = await collect(new GeminiProvider().streamChat(messages));
    expect(text.trim()).toBe("Wait until the afternoon window");
  });

  it.each([
    ["a non-200 status", { status: 429, text: "" }],
    ["an empty reply", { status: 200, text: JSON.stringify({ candidates: [] }) }],
  ])("falls back to the rule-based chat on %s", async (_label, response) => {
    fetchMock.mockResolvedValue(response);
    const text = await collect(new GeminiProvider().streamChat(messages));
    expect(text.length).toBeGreaterThan(0);
  });

  it("falls back and logs when the call throws", async () => {
    fetchMock.mockRejectedValue(new Error("network"));
    const text = await collect(new GeminiProvider().streamChat(messages));
    expect(text.length).toBeGreaterThan(0);
    expect(logger.error).toHaveBeenCalledWith("gemini_chat_error", expect.any(Object));
  });

  it("falls back without calling the network when no key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    resetEnvCache();
    const text = await collect(new GeminiProvider().streamChat(messages));
    expect(text.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
