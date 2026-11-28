import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ACTIONS, type ActionItem } from "@/domain/actions";
import { computeImpact } from "@/domain/impact";
import { makeProfile } from "../helpers/profile";

const byId = (id: string): ActionItem => {
  const action = ACTIONS.find((candidate) => candidate.id === id);
  if (!action) throw new Error(`Unknown action ${id}`);
  return action;
};
const AMBIENT = 180;
const impactOf = (ids: string[], profile = makeProfile(), ambient = AMBIENT) =>
  computeImpact(profile, ambient, ids.map(byId));
const custom = (outdoorHoursReduction: number): ActionItem => ({
  ...byId("shift-outdoor-window"),
  id: "custom-shift",
  modifier: { outdoorHoursReduction },
});

describe("computeImpact with no actions", () => {
  const impact = impactOf([]);

  it.each(["low", "central", "high"] as const)("saves nothing in the %s estimate", (tier) => {
    const metrics = impact[tier];
    expect(metrics.doseSavedUg).toBe(0);
    expect(metrics.doseReductionPct).toBe(0);
    expect(metrics.totalCo2eSavedG).toBe(0);
    expect(metrics.personalDoseAfterUg).toBe(metrics.personalDoseBeforeUg);
    expect(metrics.indoorPm25After).toBe(metrics.indoorPm25Before);
  });

  it("still cites the standard sources and describes the formula", () => {
    expect(impact.appliedActions).toEqual([]);
    expect(impact.formulaSummary.trim().length).toBeGreaterThan(0);
    expect(impact.primarySources).toEqual(
      expect.arrayContaining([
        "CPCB National AQI standards",
        "EPA Exposure Factors Handbook (Inhalation rates)",
        "Chen & Zhao 2011 (Indoor mass-balance)",
      ]),
    );
  });
});

describe("what each action changes", () => {
  it("an N95 lowers the dose but leaves indoor air unchanged", () => {
    const { central } = impactOf(["wear-n95-outside"]);
    expect(central.personalDoseAfterUg).toBeLessThan(central.personalDoseBeforeUg);
    expect(central.doseReductionPct).toBeGreaterThan(0);
    expect(central.indoorPm25After).toBe(central.indoorPm25Before);
  });

  it("a purifier lowers indoor PM2.5 and the dose", () => {
    const { central } = impactOf(["add-purifier-diy"]);
    expect(central.indoorPm25After).toBeLessThan(central.indoorPm25Before);
    expect(central.personalDoseAfterUg).toBeLessThan(central.personalDoseBeforeUg);
  });

  it("sealing a leaky home lowers indoor PM2.5, and does nothing for an already sealed home", () => {
    expect(impactOf(["seal-room-gaps"]).central.indoorPm25After).toBeLessThan(
      impactOf(["seal-room-gaps"]).central.indoorPm25Before,
    );
    const sealed = impactOf(["seal-room-gaps"], makeProfile({ homeType: "sealed" }));
    expect(sealed.central.indoorPm25After).toBe(sealed.central.indoorPm25Before);
  });

  it("switching a car commute to the metro saves transport CO2e", () => {
    const { central } = impactOf(["switch-to-metro"]);
    expect(central.transportCo2eSavedG).toBeGreaterThan(0);
    expect(central.transportCo2eAfterG).toBeLessThan(central.transportCo2eBeforeG);
    expect(central.totalCo2eSavedG).toBeGreaterThanOrEqual(central.transportCo2eSavedG);
  });

  it("never reports negative savings when the new mode is no better", () => {
    const { central } = impactOf(["switch-to-metro"], makeProfile({ commuteMode: "walk" }));
    expect(central.transportCo2eSavedG).toBe(0);
  });

  it("switching cooking from kerosene to induction cuts indoor PM2.5", () => {
    const { central } = impactOf(["switch-to-induction"], makeProfile({ cookingFuel: "kerosene" }));
    expect(central.indoorPm25After).toBeLessThan(central.indoorPm25Before);
    expect(central.cookingCo2eSavedG).toBeGreaterThanOrEqual(0);
    expect(central.cookingCo2eAfterG).toBeLessThanOrEqual(central.cookingCo2eBeforeG);
  });

  it("moving activity indoors lowers the dose", () => {
    const { central } = impactOf(["shift-outdoor-window"]);
    expect(central.personalDoseAfterUg).toBeLessThan(central.personalDoseBeforeUg);
  });

  it("combining actions saves more than either alone", () => {
    const both = impactOf(["wear-n95-outside", "add-purifier-diy"]).central.doseSavedUg;
    expect(both).toBeGreaterThan(impactOf(["wear-n95-outside"]).central.doseSavedUg);
    expect(both).toBeGreaterThan(impactOf(["add-purifier-diy"]).central.doseSavedUg);
  });

  it("reports the actions it applied and cites their sources once each", () => {
    const impact = impactOf(["wear-n95-outside", "wear-n95-outside"]);
    expect(impact.appliedActions).toHaveLength(2);
    expect(impact.primarySources.filter((s) => s === byId("wear-n95-outside").source)).toHaveLength(
      1,
    );
  });
});

describe("outdoor time model", () => {
  const doseWith = (reduction: number) =>
    computeImpact(makeProfile(), AMBIENT, [custom(reduction)]).central.personalDoseAfterUg;

  it("a larger reduction means a lower dose until outdoor time reaches its floor", () => {
    expect(doseWith(1)).toBeLessThan(doseWith(0.5));
  });

  it("never goes below the minimum outdoor time", () => {
    expect(doseWith(1.5)).toBe(doseWith(5));
  });

  it("keeps the larger reduction when several actions shift outdoor time", () => {
    const merged = computeImpact(makeProfile(), AMBIENT, [custom(0.5), custom(1), custom(0.25)]);
    expect(merged.central.personalDoseAfterUg).toBe(doseWith(1));
  });
});

describe("who the dose is calculated for", () => {
  const dose = (overrides: Parameters<typeof makeProfile>[0]) =>
    impactOf([], makeProfile(overrides)).central.personalDoseBeforeUg;

  it("uses child inhalation rates for households with children", () => {
    expect(dose({ hasChildren: true })).not.toBe(dose({}));
  });

  it("gives children priority when elders live there too", () => {
    expect(dose({ hasChildren: true, hasElders: true })).toBe(dose({ hasChildren: true }));
  });
});

describe("invariants for any household and plan", () => {
  const profile = fc.record({
    hasChildren: fc.boolean(),
    hasElders: fc.boolean(),
    commuteMode: fc.constantFrom("walk", "twoWheeler", "car", "bus", "metro" as const),
    commuteDistanceKm: fc.integer({ min: 0, max: 60 }),
    cookingFuel: fc.constantFrom("lpg", "induction", "biomass", "kerosene" as const),
    homeType: fc.constantFrom("sealed", "leaky" as const),
    purifier: fc.constantFrom("none", "small", "medium", "large" as const),
    mask: fc.constantFrom("none", "n95" as const),
  });

  it("never reports negative savings or a reduction outside 0 to 100 percent", () => {
    fc.assert(
      fc.property(
        profile,
        fc.double({ min: 0, max: 600, noNaN: true }),
        fc.subarray([...ACTIONS]),
        (overrides, ambient, actions) => {
          const impact = computeImpact(makeProfile(overrides), ambient, actions);
          return [impact.low, impact.central, impact.high].every(
            (m) =>
              m.doseSavedUg >= 0 &&
              m.totalCo2eSavedG >= 0 &&
              m.transportCo2eSavedG >= 0 &&
              m.cookingCo2eSavedG >= 0 &&
              m.doseReductionPct >= 0 &&
              m.doseReductionPct <= 100,
          );
        },
      ),
    );
  });
});
