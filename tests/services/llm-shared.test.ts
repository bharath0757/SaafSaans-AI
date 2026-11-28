import { describe, expect, it } from "vitest";
import {
  SYSTEM_PROMPT,
  buildPlanUserPrompt,
  parsePlanJson,
  yieldWords,
} from "@/services/llm/shared";
import { collect, validPlanJson } from "../helpers/llm-fixtures";
import { testPlanInput } from "../helpers/plan-input";

describe("parsePlanJson", () => {
  it("parses a valid plan and stamps the provider", () => {
    expect(parsePlanJson(JSON.stringify(validPlanJson), "gemini")?.providerUsed).toBe("gemini");
  });

  it("strips a markdown json fence", () => {
    const fenced = "```json\n" + JSON.stringify(validPlanJson) + "\n```";
    expect(parsePlanJson(fenced, "anthropic")?.headline).toBe(validPlanJson.headline);
  });

  it("returns null for invalid JSON and for schema violations", () => {
    expect(parsePlanJson("{broken", "gemini")).toBeNull();
    expect(parsePlanJson(JSON.stringify({ headline: 1 }), "gemini")).toBeNull();
  });
});

describe("prompts", () => {
  it("forbids the model from inventing numbers", () => {
    expect(SYSTEM_PROMPT).toMatch(/NEVER invent/);
  });

  it("includes the city and the computed AQI in the user prompt", () => {
    const prompt = buildPlanUserPrompt(testPlanInput);
    expect(prompt).toContain("Delhi");
    expect(prompt).toContain(String(testPlanInput.aqi));
  });
});

describe("yieldWords", () => {
  it("emits each word followed by a space", async () => {
    expect(await collect(yieldWords("clean air today"))).toBe("clean air today ");
  });
});
