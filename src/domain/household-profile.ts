import { z } from "zod";

const MAX_COMMUTE_KM = 100;
const DEFAULT_COMMUTE_KM = 10;

/** Defaults for an unknown household: a two-wheeler commuter with an LPG kitchen and a leaky home. */
export const DEFAULT_HOUSEHOLD = {
  hasChildren: false,
  hasElders: false,
  hasRespiratoryCondition: false,
  commuteMode: "twoWheeler",
  commuteDistanceKm: DEFAULT_COMMUTE_KM,
  cookingFuel: "lpg",
  homeType: "leaky",
  purifier: "none",
  mask: "none",
  budget: "low",
} as const;

/**
 * Household profile as received from the browser or read back from storage. Every field has a
 * safe default, so a partial or older saved profile still parses.
 */
export const householdProfileSchema = z.object({
  hasChildren: z.boolean().default(false),
  hasElders: z.boolean().default(false),
  hasRespiratoryCondition: z.boolean().default(false),
  commuteMode: z.enum(["walk", "cycle", "twoWheeler", "car", "bus", "metro"]).default("twoWheeler"),
  commuteDistanceKm: z.number().min(0).max(MAX_COMMUTE_KM).default(DEFAULT_COMMUTE_KM),
  cookingFuel: z.enum(["lpg", "induction", "biomass", "kerosene"]).default("lpg"),
  homeType: z.enum(["sealed", "leaky"]).default("leaky"),
  purifier: z.enum(["none", "small", "medium", "large"]).default("none"),
  mask: z.enum(["none", "cloth", "surgical", "n95"]).default("none"),
  budget: z.enum(["free", "low", "medium", "high"]).default("low"),
});
