import { z } from "zod";
import { DEFAULT_HOUSEHOLD, householdProfileSchema } from "@/domain/household-profile";

export const planRequestSchema = z.object({
  aqi: z.number().min(0).max(500),
  cityName: z.string().min(1).default("Your city"),
  ambientPm25: z.number().optional(),
  bestWindow: z
    .object({
      startHour: z.number(),
      endHour: z.number(),
      label: z.string(),
      avgAqi: z.number(),
    })
    .nullable()
    .default({
      startHour: 13,
      endHour: 16,
      label: "1:00 PM – 4:00 PM",
      avgAqi: 150,
    }),
  profile: householdProfileSchema.default(DEFAULT_HOUSEHOLD),
});

export type PlanRequestBody = z.infer<typeof planRequestSchema>;
