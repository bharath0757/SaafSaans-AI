import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { AppShell } from "@/components/AppShell";
import { AqiLadder } from "@/components/AqiLadder";
import { DashboardContent } from "@/components/dashboard/DashboardContent";
import { HourlyCard } from "@/components/dashboard/HourlyCard";
import { ImpactCards } from "@/components/dashboard/ImpactCards";
import { VerdictHero } from "@/components/dashboard/VerdictHero";
import { getAqiBand } from "@/domain/aqi";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

const hero = (aqi: number) => {
  const band = getAqiBand(aqi);
  const view = render(<VerdictHero aqi={aqi} band={band} />);
  return { ...view, band };
};

describe("<VerdictHero /> redesign", () => {
  it.each([
    [30, "bg-hero-good"],
    [80, "bg-hero-satisfactory"],
    [150, "bg-hero-moderate"],
    [250, "bg-hero-poor"],
    [350, "bg-hero-very-poor"],
    [450, "bg-hero-severe"],
  ])("tints the card for AQI %i with %s", (aqi, expected) => {
    const { container } = hero(aqi);
    expect(container.querySelector(".verdict-hero")).toHaveClass(expected);
  });

  it("hides all decorative art (clouds, skyline, mascot) from assistive technology", () => {
    const { container } = hero(320);
    const decorative = container.querySelectorAll(".decorative");
    expect(decorative.length).toBeGreaterThanOrEqual(2);
    for (const node of decorative) {
      expect(
        node.getAttribute("aria-hidden") === "true" || node.closest("[aria-hidden='true']"),
      ).toBeTruthy();
    }
  });

  it("reacts to the air: a worried masked mascot in smog, a relaxed one in clean air", () => {
    expect(hero(320).container.querySelector("svg[data-mood]")).toHaveAttribute(
      "data-mood",
      "distressed",
    );
    const clean = render(<VerdictHero aqi={30} band={getAqiBand(30)} />);
    expect(clean.container.querySelector("svg[data-mood]")).toHaveAttribute("data-mood", "happy");
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = hero(320);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});

describe("<AqiLadder /> redesign", () => {
  it("keeps the real reading available to screen readers while the visible number animates", () => {
    const { container } = render(<AqiLadder aqi={312} band={getAqiBand(312)} />);
    expect(screen.getByText("Air quality index 312")).toHaveClass("sr-only");
    expect(container.querySelector("[aria-hidden='true']")).toHaveTextContent("312");
  });

  it("describes the scale position in an image label", () => {
    render(<AqiLadder aqi={312} band={getAqiBand(312)} />);
    expect(
      screen.getByRole("img", { name: "AQI 312, Very poor, on a scale from 0 to 500" }),
    ).toBeInTheDocument();
  });

  it("names every band under the scale", () => {
    const { container } = render(<AqiLadder aqi={312} band={getAqiBand(312)} />);
    const labels = [...container.querySelectorAll("ol li")].map((li) => li.textContent);
    expect(labels).toEqual(["Good", "Satisfactory", "Moderate", "Poor", "Very poor", "Severe"]);
  });

  it("switches to white text with a ringed bar when shown on the hero", () => {
    const { container } = render(<AqiLadder aqi={312} band={getAqiBand(312)} onHero />);
    expect(container.firstChild).toHaveClass("text-white");
    expect(container.querySelector(".ring-white\\/70")).not.toBeNull();
  });

  it("uses the normal ink colour away from the hero", () => {
    const { container } = render(<AqiLadder aqi={50} band={getAqiBand(50)} />);
    expect(container.firstChild).toHaveClass("text-ink");
  });

  it("skips the knob transition when reduced motion is requested", () => {
    const { container } = render(<AqiLadder aqi={50} band={getAqiBand(50)} reduceMotion />);
    expect(container.querySelector(".transition-\\[left\\]")).toBeNull();
  });
});

describe("hourly and impact motion", () => {
  const point = airQualityFixture.hourly[3];

  it("staggers each hourly bar by its position in the strip", () => {
    if (!point) throw new Error("fixture has no hourly data");
    const { container } = render(<HourlyCard point={point} isCleanest={false} index={4} />);
    expect(container.querySelector(".animate-grow-y")).toHaveStyle({ animationDelay: "140ms" });
  });

  it("starts the first bar immediately by default", () => {
    if (!point) throw new Error("fixture has no hourly data");
    const { container } = render(<HourlyCard point={point} isCleanest />);
    expect(container.querySelector(".animate-grow-y")).toHaveStyle({ animationDelay: "0ms" });
    expect(screen.getByText("Best")).toBeInTheDocument();
  });

  it("grows the before and after impact bars in", () => {
    const { container } = render(<ImpactCards impact={planResponseFixture.impact} />);
    expect(container.querySelectorAll(".animate-grow-x")).toHaveLength(2);
  });
});

describe("page chrome and entrance", () => {
  it("reveals each dashboard section in turn", () => {
    const { container } = render(
      <DashboardContent
        airQuality={airQualityFixture}
        planData={planResponseFixture}
        locationName="Delhi"
        locale="en"
        onEditLocation={() => undefined}
        onEditRoutine={() => undefined}
      />,
    );
    expect(container.querySelectorAll(".animate-rise")).toHaveLength(5);
  });

  it("skips the plan section while the plan is missing", () => {
    const { container } = render(
      <DashboardContent
        airQuality={airQualityFixture}
        planData={null}
        locationName="Delhi"
        locale="en"
        onEditLocation={() => undefined}
        onEditRoutine={() => undefined}
      />,
    );
    expect(container.querySelectorAll(".animate-rise")).toHaveLength(4);
  });

  it("shows the wordmark with its Hindi name and keeps the main landmark", () => {
    const { container } = render(<AppShell>content</AppShell>);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: /saafsaans/i })).toBeInTheDocument();
    expect(within(header).getByText("साफ़ साँस")).toHaveAttribute("lang", "hi");
    expect(screen.getByRole("main")).toHaveTextContent("content");
    expect(container.querySelector("header")).toHaveClass("sticky");
  });
});
