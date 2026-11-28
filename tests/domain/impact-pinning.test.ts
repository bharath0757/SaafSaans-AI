import { describe, expect, it } from "vitest";
import { ACTIONS, type ActionItem, type HouseholdProfile } from "@/domain/actions";
import { getCookingFuelSpec } from "@/domain/constants";
import { computeExposure } from "@/domain/exposure";
import { computeImpact } from "@/domain/impact";
import { indoorPm25 } from "@/domain/indoor";

const AMBIENT_PM25 = 250;
const profile: HouseholdProfile = {
  hasChildren: false,
  hasElders: false,
  hasRespiratoryCondition: false,
  commuteMode: "twoWheeler",
  commuteDistanceKm: 12,
  cookingFuel: "biomass",
  homeType: "leaky",
  purifier: "none",
  mask: "none",
  budget: "low",
};

function action(id: string): ActionItem {
  const found = ACTIONS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Unknown action ${id}`);
  return found;
}
const impact = (actions: ActionItem[], overrides: Partial<HouseholdProfile> = {}) =>
  computeImpact({ ...profile, ...overrides }, AMBIENT_PM25, actions).central;

describe("demographic resolution", () => {
  const dose = (overrides: Partial<HouseholdProfile>) => impact([], overrides).personalDoseBeforeUg;

  it("treats elders differently from adults", () => {
    expect(dose({ hasElders: true })).not.toBe(dose({}));
  });

  it("gives children precedence over elders", () => {
    expect(dose({ hasChildren: true, hasElders: true })).toBe(dose({ hasChildren: true }));
  });
});

describe("combining actions keeps every action's effect", () => {
  const withMask = action("wear-n95-outside");

  it.each([
    ["purifier", "add-purifier-diy", "indoorPm25After"],
    ["home sealing", "seal-room-gaps", "indoorPm25After"],
    ["commute mode", "switch-to-metro", "transportCo2eSavedG"],
    ["cooking fuel", "switch-to-induction", "cookingCo2eSavedG"],
  ] as const)("a later, unrelated action does not undo the %s change", (_name, id, field) => {
    const alone = impact([action(id)])[field];
    expect(impact([action(id), withMask])[field]).toBe(alone);
  });

  it("the indoor changes really lower indoor PM2.5 and the swaps really save CO2e", () => {
    const base = impact([]);
    expect(impact([action("add-purifier-diy")]).indoorPm25After).toBeLessThan(base.indoorPm25After);
    expect(impact([action("seal-room-gaps")]).indoorPm25After).toBeLessThan(base.indoorPm25After);
    expect(impact([action("switch-to-metro")]).transportCo2eSavedG).toBeGreaterThan(0);
    expect(impact([action("switch-to-induction")]).cookingCo2eSavedG).toBeGreaterThan(0);
  });
});

describe("cooking emissions", () => {
  it("is the fuel's hourly CO2e over 1.5 cooking hours a day", () => {
    const perHour = getCookingFuelSpec("biomass").co2ePerHour.central;
    expect(impact([]).cookingCo2eBeforeG).toBe(Math.round(perHour * 1.5));
  });

  it("reports the saving as before minus after and adds it to the total", () => {
    const result = impact([action("switch-to-induction")]);
    expect(result.cookingCo2eSavedG).toBe(result.cookingCo2eBeforeG - result.cookingCo2eAfterG);
    expect(result.totalCo2eSavedG).toBe(result.transportCo2eSavedG + result.cookingCo2eSavedG);
  });
});

describe("the 24-hour day", () => {
  /** Dose for a day split into home, outdoors and transit, computed straight from the models. */
  function expectedDose(outdoorHours: number) {
    const indoor = indoorPm25(
      {
        outdoorPm25: AMBIENT_PM25,
        homeType: profile.homeType,
        purifier: profile.purifier,
        indoorSourceRate: getCookingFuelSpec("biomass").pm25EmissionRate.central,
      },
      "central",
    );
    const transitHours = 1.5;
    return computeExposure(
      [
        {
          label: "Home",
          concentration: indoor.indoorPm25,
          hours: 24 - outdoorHours - transitHours,
          activity: "rest",
          mask: "none",
        },
        {
          label: "Outdoors",
          concentration: AMBIENT_PM25,
          hours: outdoorHours,
          activity: "moderate",
          mask: "none",
        },
        {
          label: "Transit",
          concentration: AMBIENT_PM25,
          hours: transitHours,
          activity: "light",
          mask: "none",
        },
      ],
      "adult",
      "central",
    ).totalDose;
  }

  it("splits a default day into 20.5 h at home, 2 h outdoors and 1.5 h in transit", () => {
    expect(impact([]).personalDoseBeforeUg).toBe(Math.round(expectedDose(2)));
  });

  it("moves an hour indoors when outdoor time is shifted away from peak smog", () => {
    expect(impact([action("shift-outdoor-window")]).personalDoseAfterUg).toBe(
      Math.round(expectedDose(1)),
    );
  });
});

describe("cited sources", () => {
  it("always cites the AQI standard, inhalation rates and the mass-balance model", () => {
    expect(computeImpact(profile, AMBIENT_PM25, []).primarySources).toEqual([
      "CPCB National AQI standards",
      "EPA Exposure Factors Handbook (Inhalation rates)",
      "Chen & Zhao 2011 (Indoor mass-balance)",
    ]);
  });

  it("adds each applied action's source once, ahead of the standard references", () => {
    const applied = [action("add-purifier-diy"), action("seal-room-gaps")];
    const result = computeImpact(profile, AMBIENT_PM25, applied).primarySources;
    for (const item of applied) expect(result).toContain(item.source);
    expect(new Set(result).size).toBe(result.length);
  });
});
