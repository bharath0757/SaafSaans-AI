import { describe, expect, it } from "vitest";
import { RuleBasedPlanner } from "@/services/llm/rule-based";
import type { PlanOutput } from "@/services/llm/types";
import { collect, validPlanJson } from "../helpers/llm-fixtures";
import { testPlanInput } from "../helpers/plan-input";

const planner = new RuleBasedPlanner();
const withProfile = (overrides: Partial<typeof testPlanInput.profile>) => ({
  ...testPlanInput,
  profile: { ...testPlanInput.profile, ...overrides },
});
const planContext: PlanOutput = { ...validPlanJson, providerUsed: "rule-based" };
const ask = (content: string, ctx?: PlanOutput) =>
  collect(planner.streamChat([{ role: "user", content }], ctx));

describe("RuleBasedPlanner.generatePlan", () => {
  it("prioritises children in the headline", async () => {
    const plan = await planner.generatePlan(withProfile({ hasChildren: true }));
    expect(plan.headline).toContain("children");
  });

  it("mentions respiratory precautions when there are no children", async () => {
    const plan = await planner.generatePlan(
      withProfile({ hasChildren: false, hasRespiratoryCondition: true }),
    );
    expect(plan.headline).toContain("respiratory");
  });

  it("recommends masks on the commute when AQI is high", async () => {
    const plan = await planner.generatePlan({ ...testPlanInput, aqi: 320 });
    expect(plan.routine.some((step) => step.maskRecommended)).toBe(true);
  });

  it("supplies safe default hacks and swaps when no actions apply", async () => {
    const plan = await planner.generatePlan({ ...testPlanInput, applicableActions: [] });
    expect(plan.indoorHacks[0]?.title).toContain("windows sealed");
    expect(plan.sustainableSwaps[0]?.title).toContain("Carpool");
  });
});

describe("RuleBasedPlanner.streamChat", () => {
  it("explains masks", async () => {
    expect(await ask("Which mask should I wear against smog?")).toMatch(/N95/);
  });

  it("uses the plan's cleanest window when answering about ventilation", async () => {
    const generated = await planner.generatePlan(testPlanInput);
    expect(await ask("When should I ventilate my room?", generated)).toContain(
      testPlanInput.bestWindow?.label,
    );
  });

  it("explains when a window is unavailable", async () => {
    expect(await ask("When should I open the window for fresh air?")).toContain(
      "No cleanest outdoor window",
    );
  });

  it("gives a plan-based answer to other in-scope questions", async () => {
    expect(await ask("What can the family do about winter smog?", planContext)).toContain(
      planContext.headline,
    );
  });

  it("declines out-of-scope requests", async () => {
    expect(await ask("Write me a poem about football")).toMatch(/air quality/i);
  });
});
