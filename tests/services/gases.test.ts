import { describe, expect, it } from "vitest";
import { openMeteoResponseSchema } from "@/services/air-quality";
import { buildHourlyPoints } from "@/services/air-quality/transform";

const base = {
  latitude: 1,
  longitude: 1,
  hourly: { time: ["2026-11-19T10:00", "2026-11-19T11:00"], pm2_5: [50, 60], pm10: [90, 100] },
};
const parse = (hourly: Record<string, unknown>) =>
  buildHourlyPoints(
    openMeteoResponseSchema.parse({ ...base, hourly: { ...base.hourly, ...hourly } }),
  );

describe("hourly gas readings", () => {
  it("carries each gas through, rounded, under its short name", () => {
    const [first] = parse({
      carbon_monoxide: [412.6, 400],
      sulphur_dioxide: [8.4, 9],
      nitrogen_dioxide: [31.5, 30],
      ozone: [55.2, 56],
    });
    expect(first?.gases).toEqual({ co: 413, so2: 8, no2: 32, o3: 55 });
  });

  it("leaves gases out entirely when the provider sent none", () => {
    const [first] = parse({});
    expect(first).not.toHaveProperty("gases");
  });

  it("keeps only the gases that have a value for that hour", () => {
    const points = parse({ ozone: [40, null], nitrogen_dioxide: [null, null] });
    expect(points[0]?.gases).toEqual({ o3: 40 });
    expect(points[1]).not.toHaveProperty("gases");
  });

  it("accepts the optional gas arrays in the schema, including null entries", () => {
    expect(
      openMeteoResponseSchema.safeParse({ ...base, hourly: { ...base.hourly, ozone: [null, 1] } })
        .success,
    ).toBe(true);
    expect(
      openMeteoResponseSchema.safeParse({ ...base, hourly: { ...base.hourly, ozone: ["x"] } })
        .success,
    ).toBe(false);
  });
});
