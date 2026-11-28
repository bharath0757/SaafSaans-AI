import type { HouseholdProfile } from "@/domain/actions";

/** A baseline household (leaky home, car commute, LPG, no mask or purifier) with overrides. */
export const makeProfile = (overrides: Partial<HouseholdProfile> = {}): HouseholdProfile => ({
  hasChildren: false,
  hasElders: false,
  hasRespiratoryCondition: false,
  commuteMode: "car",
  commuteDistanceKm: 12,
  cookingFuel: "lpg",
  homeType: "leaky",
  purifier: "none",
  mask: "none",
  budget: "low",
  ...overrides,
});
