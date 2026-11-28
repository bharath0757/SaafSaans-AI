import { describe, expect, it } from "vitest";
import { formatObservationTime } from "@/lib/format-time";

describe("formatObservationTime", () => {
  it("shows an Open-Meteo local timestamp as short readable text", () => {
    expect(formatObservationTime("2026-11-19T14:00")).toMatch(/19 Nov.*2:00\s?pm/i);
  });

  it("does not shift the time: it is already the place's local time", () => {
    expect(formatObservationTime("2026-11-19T00:30")).toMatch(/12:30\s?am/i);
  });

  it("uses the selected language", () => {
    const english = formatObservationTime("2026-11-19T14:00", "en");
    expect(formatObservationTime("2026-11-19T14:00", "hi")).not.toBe(english);
    expect(formatObservationTime("2026-11-19T14:00", "te")).not.toBe(english);
  });

  it("returns text that is not an ISO timestamp unchanged", () => {
    expect(formatObservationTime("Updated 10:00 AM")).toBe("Updated 10:00 AM");
    expect(formatObservationTime("")).toBe("");
  });

  it("returns impossible dates and times unchanged instead of guessing", () => {
    expect(formatObservationTime("2026-13-45T10:00")).toBe("2026-13-45T10:00");
    expect(formatObservationTime("2026-11-19T27:00")).toBe("2026-11-19T27:00");
  });
});
