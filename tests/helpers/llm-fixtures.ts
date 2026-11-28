import type { PlanOutput } from "@/services/llm/types";

/** A schema-valid plan as an LLM would return it (providerUsed is set by the adapter). */
export const validPlanJson: Omit<PlanOutput, "providerUsed"> = {
  headline: "Stay indoors this morning",
  summary: "Air is very poor until noon.",
  routine: [
    {
      timeWindow: "1 PM – 4 PM",
      activity: "Walk",
      action: "Go out in the cleanest window",
      location: "outdoor",
      maskRecommended: true,
    },
  ],
  indoorHacks: [{ title: "Seal gaps", description: "Use weather tape", costBand: "low" }],
  sustainableSwaps: [
    { title: "Metro", description: "Take the metro", estimatedCo2eSaved: "200 g" },
  ],
};

export async function collect(stream: AsyncIterable<string>): Promise<string> {
  let out = "";
  for await (const chunk of stream) out += chunk;
  return out;
}
