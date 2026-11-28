import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Mascot } from "@/components/visual/Mascot";
import { mascotStateForBand } from "@/components/visual/mascot-state";
import { Reveal } from "@/components/visual/Reveal";
import { Skyline } from "@/components/visual/Skyline";
import { tokens, type AqiBandKey } from "@/design/tokens";

const BANDS = Object.keys(tokens.aqi) as AqiBandKey[];

describe("mascotStateForBand", () => {
  it.each([
    ["good", "happy", false],
    ["satisfactory", "happy", false],
    ["moderate", "neutral", false],
    ["poor", "worried", true],
    ["veryPoor", "distressed", true],
    ["severe", "distressed", true],
  ] as const)("%s air: %s mood, mask %s", (band, mood, mask) => {
    expect(mascotStateForBand(band)).toEqual({ mood, mask });
  });

  it("covers every AQI band", () => {
    for (const band of BANDS) expect(mascotStateForBand(band)).toBeDefined();
  });

  it("only puts a mask on once the air is poor or worse", () => {
    const masked = BANDS.filter((band) => mascotStateForBand(band).mask);
    expect(masked).toEqual(["poor", "veryPoor", "severe"]);
  });
});

describe("<Mascot />", () => {
  it("is hidden from assistive technology", () => {
    const { container } = render(<Mascot band="good" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("reflects the band's mood and mask in data attributes", () => {
    const { container } = render(<Mascot band="severe" />);
    expect(container.querySelector("svg")).toHaveAttribute("data-mood", "distressed");
    expect(container.querySelector("svg")).toHaveAttribute("data-mask", "true");
  });

  it("shows a smile and no mask in clean air", () => {
    const { container } = render(<Mascot band="good" />);
    expect(container.querySelector("rect[rx='7']")).toBeNull();
    expect(container.querySelector("path[d^='M42 55']")).not.toBeNull();
  });

  it("shows a straight mouth for moderate air, with no mask", () => {
    const { container } = render(<Mascot band="moderate" />);
    expect(container.querySelector("path[d^='M44 57']")).not.toBeNull();
    expect(container.querySelector("rect[rx='7']")).toBeNull();
  });

  it("wears a mask with worried brows in poor air, without distress effects", () => {
    const { container } = render(<Mascot band="poor" />);
    expect(container.querySelector("rect[rx='7']")).not.toBeNull();
    expect(container.querySelector(".animate-sweat")).toBeNull();
  });

  it("adds sweat and cough puffs only when distressed", () => {
    const { container } = render(<Mascot band="veryPoor" />);
    expect(container.querySelector(".animate-sweat")).not.toBeNull();
    expect(container.querySelectorAll(".animate-puff")).toHaveLength(2);
  });

  it("scales with the requested width and keeps its proportions", () => {
    const { container } = render(<Mascot band="good" size={100} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("width", "100");
    expect(svg).toHaveAttribute("height", "140");
  });
});

describe("decorative art", () => {
  it("hides the skyline from assistive technology and drops it in print and high contrast", () => {
    const { container } = render(<Skyline className="extra" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass("decorative", "extra");
  });
});

describe("<Reveal />", () => {
  it("renders its children inside an entrance animation", () => {
    const { container } = render(<Reveal>Hello</Reveal>);
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(container.firstChild).toHaveClass("animate-rise");
  });

  it("staggers the entrance with the given delay and accepts extra classes", () => {
    const { container } = render(
      <Reveal delayMs={240} className="space-y-2">
        x
      </Reveal>,
    );
    expect(container.firstChild).toHaveStyle({ animationDelay: "240ms" });
    expect(container.firstChild).toHaveClass("space-y-2");
  });

  it("starts immediately by default", () => {
    const { container } = render(<Reveal>x</Reveal>);
    expect(container.firstChild).toHaveStyle({ animationDelay: "0ms" });
  });
});
