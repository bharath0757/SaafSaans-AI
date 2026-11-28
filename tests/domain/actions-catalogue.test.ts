import { describe, expect, it } from "vitest";
import { ACTIONS, getApplicableActions, type ActionItem } from "@/domain/actions";
import { makeProfile } from "../helpers/profile";

const byId = (id: string): ActionItem => {
  const action = ACTIONS.find((candidate) => candidate.id === id);
  if (!action) throw new Error(`Unknown action ${id}`);
  return action;
};
const applicable = (id: string, profile = makeProfile(), aqi = 250) =>
  byId(id).isApplicable(profile, aqi);

describe("action catalogue integrity", () => {
  it("contains exactly the documented actions", () => {
    expect(ACTIONS.map((action) => action.id)).toEqual([
      "shift-outdoor-window",
      "wear-n95-outside",
      "seal-room-gaps",
      "add-purifier-diy",
      "timed-ventilation",
      "switch-to-metro",
      "switch-to-induction",
    ]);
  });

  it("has unique ids and complete, non-empty metadata for every action", () => {
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
    for (const action of ACTIONS) {
      for (const text of [
        action.title,
        action.description,
        action.explanation,
        action.source,
        action.icon,
      ]) {
        expect(text.trim().length).toBeGreaterThan(0);
      }
      expect(["routine", "indoor", "alternative"]).toContain(action.category);
      expect(["free", "low", "medium", "high"]).toContain(action.costBand);
      expect(Object.keys(action.modifier).length).toBeGreaterThan(0);
    }
  });

  it("states each action's effect as a precise modifier", () => {
    expect(byId("shift-outdoor-window").modifier).toEqual({ outdoorHoursReduction: 1 });
    expect(byId("wear-n95-outside").modifier).toEqual({ targetMask: "n95" });
    expect(byId("seal-room-gaps").modifier).toEqual({ targetHomeType: "sealed" });
    expect(byId("add-purifier-diy").modifier).toEqual({ targetPurifier: "medium" });
    expect(byId("timed-ventilation").modifier).toEqual({ ventilationWindowOnly: true });
    expect(byId("switch-to-metro").modifier).toEqual({ targetCommuteMode: "metro" });
    expect(byId("switch-to-induction").modifier).toEqual({ targetCookingFuel: "induction" });
  });

  it("groups actions into routine, indoor and alternative categories", () => {
    const categoryOf = (id: string) => byId(id).category;
    expect(categoryOf("shift-outdoor-window")).toBe("routine");
    expect(categoryOf("seal-room-gaps")).toBe("indoor");
    expect(categoryOf("switch-to-metro")).toBe("alternative");
  });
});

describe("when each action applies", () => {
  it("shifts outdoor activity only above AQI 100", () => {
    expect(applicable("shift-outdoor-window", makeProfile(), 100)).toBe(false);
    expect(applicable("shift-outdoor-window", makeProfile(), 101)).toBe(true);
  });

  it("recommends an N95 above AQI 150, and only to people not already wearing one", () => {
    expect(applicable("wear-n95-outside", makeProfile(), 150)).toBe(false);
    expect(applicable("wear-n95-outside", makeProfile(), 151)).toBe(true);
    expect(applicable("wear-n95-outside", makeProfile({ mask: "n95" }), 400)).toBe(false);
  });

  it("recommends sealing gaps above AQI 200, and only for leaky homes", () => {
    expect(applicable("seal-room-gaps", makeProfile(), 200)).toBe(false);
    expect(applicable("seal-room-gaps", makeProfile(), 201)).toBe(true);
    expect(applicable("seal-room-gaps", makeProfile({ homeType: "sealed" }), 400)).toBe(false);
  });

  it("recommends a purifier above AQI 150, and only to homes without one", () => {
    expect(applicable("add-purifier-diy", makeProfile(), 150)).toBe(false);
    expect(applicable("add-purifier-diy", makeProfile(), 151)).toBe(true);
    expect(applicable("add-purifier-diy", makeProfile({ purifier: "small" }), 400)).toBe(false);
  });

  it("recommends timed ventilation above AQI 200 for everyone", () => {
    expect(applicable("timed-ventilation", makeProfile(), 200)).toBe(false);
    expect(applicable("timed-ventilation", makeProfile({ homeType: "sealed" }), 201)).toBe(true);
  });

  it("suggests the metro only to people who drive or ride a two-wheeler, at any AQI", () => {
    expect(applicable("switch-to-metro", makeProfile({ commuteMode: "car" }), 0)).toBe(true);
    expect(applicable("switch-to-metro", makeProfile({ commuteMode: "twoWheeler" }), 0)).toBe(true);
    expect(applicable("switch-to-metro", makeProfile({ commuteMode: "walk" }), 400)).toBe(false);
    expect(applicable("switch-to-metro", makeProfile({ commuteMode: "metro" }), 400)).toBe(false);
  });

  it("suggests induction only to households cooking on biomass or kerosene", () => {
    expect(applicable("switch-to-induction", makeProfile({ cookingFuel: "biomass" }))).toBe(true);
    expect(applicable("switch-to-induction", makeProfile({ cookingFuel: "kerosene" }))).toBe(true);
    expect(applicable("switch-to-induction", makeProfile({ cookingFuel: "lpg" }))).toBe(false);
    expect(applicable("switch-to-induction", makeProfile({ cookingFuel: "induction" }))).toBe(
      false,
    );
  });
});

describe("getApplicableActions", () => {
  it("returns nothing actionable on a clean day for a household with no gaps", () => {
    const profile = makeProfile({ commuteMode: "walk" });
    expect(getApplicableActions(profile, 40)).toEqual([]);
  });

  it("returns every smog action at severe AQI for a high-risk household", () => {
    const profile = makeProfile({ cookingFuel: "biomass" });
    expect(getApplicableActions(profile, 400).map((a) => a.id)).toEqual(ACTIONS.map((a) => a.id));
  });
});
