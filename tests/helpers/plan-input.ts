import { ACTIONS } from "@/domain/actions";
import { computeImpact } from "@/domain/impact";
import type { PlanInput } from "@/services/llm/types";

/** A realistic Delhi household plan input used across LLM and route tests. */
export const testPlanInput: PlanInput = {
  profile: {
    hasChildren: true,
    hasElders: false,
    hasRespiratoryCondition: false,
    commuteMode: "twoWheeler",
    commuteDistanceKm: 12,
    cookingFuel: "lpg",
    homeType: "leaky",
    purifier: "none",
    mask: "none",
    budget: "low",
  },
  aqi: 320,
  bandLabel: "Very Poor",
  cityName: "Delhi",
  bestWindow: {
    startHour: 13,
    endHour: 16,
    label: "1:00 PM – 4:00 PM",
    avgAqi: 180,
  },
  impact: computeImpact(
    {
      hasChildren: true,
      hasElders: false,
      hasRespiratoryCondition: false,
      commuteMode: "twoWheeler",
      commuteDistanceKm: 12,
      cookingFuel: "lpg",
      homeType: "leaky",
      purifier: "none",
      mask: "none",
      budget: "low",
    },
    240,
    ACTIONS.slice(0, 3),
  ),
  applicableActions: ACTIONS.slice(0, 3),
};
