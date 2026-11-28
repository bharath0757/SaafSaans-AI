import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HourlyCard } from "@/components/dashboard/HourlyCard";
import { HourlyStrip } from "@/components/dashboard/HourlyStrip";
import { ImpactCards } from "@/components/dashboard/ImpactCards";
import {
  availableMetrics,
  metricScaleMax,
  metricValue,
} from "@/components/dashboard/hourly-metrics";
import { t } from "@/i18n/dictionaries";
import type { HourlyAqiPoint } from "@/services/air-quality";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

const point = (overrides: Partial<HourlyAqiPoint> = {}): HourlyAqiPoint => ({
  time: "2026-11-19T13:00",
  hour: 13,
  pm25: 150.6,
  pm10: 240.4,
  aqi: 312,
  bandKey: "veryPoor",
  ...overrides,
});

describe("hourly metrics", () => {
  it("reads the chosen value for an hour, rounding particle readings", () => {
    expect(metricValue(point(), "aqi")).toBe(312);
    expect(metricValue(point(), "pm25")).toBe(151);
    expect(metricValue(point(), "pm10")).toBe(240);
  });

  it("scales AQI bars on the full 0-500 scale", () => {
    expect(metricScaleMax([point({ aqi: 50 })], "aqi")).toBe(500);
  });

  it("scales particle bars to the tallest hour, and never to zero", () => {
    const points = [point({ pm25: 80 }), point({ pm25: 200 }), point({ pm25: 120 })];
    expect(metricScaleMax(points, "pm25")).toBe(200);
    expect(metricScaleMax([point({ pm10: 0 })], "pm10")).toBe(1);
    expect(metricScaleMax([], "pm10")).toBe(1);
  });
});

describe("<HourlyCard /> bars", () => {
  const bar = (container: HTMLElement) => container.querySelector(".animate-grow-y") as HTMLElement;

  it("describes the hour for screen readers, in 12-hour time", () => {
    render(<HourlyCard point={point({ hour: 0 })} isCleanest={false} />);
    expect(screen.getByLabelText("12 AM: AQI 312, Very poor")).toBeInTheDocument();
  });

  it.each([
    [12, "12 PM"],
    [13, "1 PM"],
    [23, "11 PM"],
  ])("labels hour %i as %s", (hour, label) => {
    render(<HourlyCard point={point({ hour })} isCleanest={false} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("includes the unit when showing particle readings", () => {
    const { rerender } = render(<HourlyCard point={point()} isCleanest={false} metric="pm25" />);
    expect(screen.getByLabelText("1 PM: PM2.5 151 µg/m³, Very poor")).toBeInTheDocument();
    rerender(<HourlyCard point={point()} isCleanest={false} metric="pm10" />);
    expect(screen.getByLabelText("1 PM: PM10 240 µg/m³, Very poor")).toBeInTheDocument();
  });

  it("fills the bar in proportion to the value on its scale", () => {
    const { container } = render(<HourlyCard point={point({ aqi: 250 })} isCleanest={false} />);
    expect(bar(container)).toHaveStyle({ height: "80px" });
  });

  it("keeps a tiny reading visible and never overflows", () => {
    const small = render(<HourlyCard point={point({ aqi: 1 })} isCleanest={false} />);
    expect(bar(small.container)).toHaveStyle({ height: "6px" });
    const huge = render(
      <HourlyCard point={point({ aqi: 500 })} isCleanest={false} scaleMax={100} />,
    );
    expect(bar(huge.container)).toHaveStyle({ height: "160px" });
  });

  it("marks the cleanest window", () => {
    const { rerender } = render(<HourlyCard point={point()} isCleanest />);
    expect(screen.getByText("Best")).toBeInTheDocument();
    rerender(<HourlyCard point={point()} isCleanest={false} />);
    expect(screen.queryByText("Best")).toBeNull();
  });
});

describe("<HourlyStrip /> metric pills", () => {
  const renderStrip = () =>
    render(
      <HourlyStrip hourly={airQualityFixture.hourly} bestWindow={airQualityFixture.bestWindow} />,
    );

  it("offers AQI, PM2.5 and PM10, with AQI chosen first", () => {
    renderStrip();
    const group = screen.getByRole("group", { name: t("en", "hourlyMetricLabel") });
    const pills = within(group).getAllByRole("button");
    expect(pills.map((pill) => pill.textContent)).toEqual(["AQI", "PM2.5", "PM10"]);
    expect(pills.map((pill) => pill.getAttribute("aria-pressed"))).toEqual([
      "true",
      "false",
      "false",
    ]);
  });

  it("switches every bar to the chosen reading", () => {
    renderStrip();
    expect(screen.getAllByLabelText(/: AQI \d+,/)).toHaveLength(airQualityFixture.hourly.length);
    fireEvent.click(screen.getByRole("button", { name: "PM2.5" }));
    expect(screen.getByRole("button", { name: "PM2.5" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "AQI" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByLabelText(/: PM2\.5 \d+ µg\/m³,/)).toHaveLength(
      airQualityFixture.hourly.length,
    );
    expect(screen.queryAllByLabelText(/: AQI \d+,/)).toHaveLength(0);
  });

  it("still offers the table view", () => {
    renderStrip();
    fireEvent.click(screen.getByRole("button", { name: t("en", "showTable") }));
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});

describe("<ImpactCards /> headline figure", () => {
  const { impact } = planResponseFixture;

  it("shows the reduction as a large decorative number and as readable text", () => {
    const { container } = render(<ImpactCards impact={impact} />);
    const big = container.querySelector("p[aria-hidden='true']");
    expect(big).toHaveTextContent(`${impact.central.doseReductionPct}%`);
    expect(
      screen.getByText(
        new RegExp(`${impact.central.doseReductionPct}% ${t("en", "impactHeadline")}`),
      ),
    ).toBeInTheDocument();
  });

  it("keeps the explanation and the table toggle", () => {
    render(<ImpactCards impact={impact} />);
    expect(screen.getByText(t("en", "impactTitle"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: t("en", "showTable") }));
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});

describe("gas metrics", () => {
  const withGases = airQualityFixture.hourly.map((hour, index) => ({
    ...hour,
    gases: { co: 400 + index, so2: 5, no2: 30, o3: 50 },
  }));

  it("reads a gas value for an hour, or 0 when that hour has none", () => {
    expect(metricValue(point({ gases: { co: 412 } }), "co")).toBe(412);
    expect(metricValue(point(), "co")).toBe(0);
    expect(metricValue(point({ gases: { o3: 55 } }), "no2")).toBe(0);
  });

  it("only offers gas pills when the provider sent that gas", () => {
    expect(availableMetrics(airQualityFixture.hourly).map((m) => m.id)).toEqual([
      "aqi",
      "pm25",
      "pm10",
    ]);
    expect(availableMetrics(withGases).map((m) => m.id)).toEqual([
      "aqi",
      "pm25",
      "pm10",
      "co",
      "so2",
      "no2",
      "o3",
    ]);
    const onlyOzone = [point({ gases: { o3: 40 } })];
    expect(availableMetrics(onlyOzone).map((m) => m.id)).toEqual(["aqi", "pm25", "pm10", "o3"]);
  });

  it("shows the gas pills and switches the bars to a gas", () => {
    render(<HourlyStrip hourly={withGases} bestWindow={airQualityFixture.bestWindow} />);
    const group = screen.getByRole("group", { name: t("en", "hourlyMetricLabel") });
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["AQI", "PM2.5", "PM10", "CO", "SO2", "NO2", "O3"]);
    fireEvent.click(screen.getByRole("button", { name: "O3" }));
    expect(screen.getAllByLabelText(/: O3 50 µg\/m³,/)).toHaveLength(withGases.length);
  });

  it("scales a gas to its own tallest hour", () => {
    expect(metricScaleMax(withGases, "co")).toBe(400 + withGases.length - 1);
  });
});
