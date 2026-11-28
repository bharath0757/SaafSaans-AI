import type { PlanResponse } from "@/hooks/useDashboardData";
import { processOpenMeteoData } from "@/services/air-quality/transform";
import { RuleBasedPlanner } from "@/services/llm/rule-based";
import { testPlanInput } from "./plan-input";

const hours = Array.from(
  { length: 24 },
  (_, hour) => `2026-11-19T${String(hour).padStart(2, "0")}:00`,
);

/** A realistic air-quality summary (AQI in the Very poor band) built through the real transform. */
export const airQualityFixture = processOpenMeteoData(
  {
    latitude: 28.6,
    longitude: 77.2,
    current: { time: "2026-11-19T14:00", pm2_5: 190, pm10: 300 },
    hourly: {
      time: hours,
      pm2_5: hours.map((_, hour) => 120 + ((hour * 13) % 90)),
      pm10: hours.map((_, hour) => 200 + ((hour * 17) % 120)),
    },
  },
  28.6,
  77.2,
  false,
);

/** A complete plan response: rule-based plan plus the impact computed for `testPlanInput`. */
export const planResponseFixture: PlanResponse = {
  plan: await new RuleBasedPlanner().generatePlan(testPlanInput),
  impact: testPlanInput.impact,
  appliedActions: testPlanInput.applicableActions,
} as PlanResponse;
