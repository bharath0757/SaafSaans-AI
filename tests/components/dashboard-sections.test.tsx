import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActionStrip } from "@/components/dashboard/ActionStrip";
import { FamilyMoods } from "@/components/dashboard/FamilyMoods";
import { LiveAirCard } from "@/components/dashboard/LiveAirCard";
import { t } from "@/i18n/dictionaries";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

describe("<LiveAirCard />", () => {
  const renderCard = (props: Partial<Parameters<typeof LiveAirCard>[0]> = {}) =>
    render(
      <LiveAirCard locationName="Delhi" locale="en" {...props}>
        <p>reading</p>
      </LiveAirCard>,
    );

  it("is the page's one h1, with the place and its content", () => {
    renderCard();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      t("en", "realTimeAirQuality"),
    );
    expect(screen.getByText("Delhi")).toBeInTheDocument();
    expect(screen.getByText("reading")).toBeInTheDocument();
  });

  it("shows the observation time in readable form", () => {
    renderCard({ timestamp: "2026-11-19T14:00" });
    expect(screen.getByText(/19 Nov.*2:00\s?pm/i)).toBeInTheDocument();
  });

  it("flags out-of-date data", () => {
    renderCard({ isStale: true });
    expect(screen.getByText(t("en", "staleNotice"))).toBeInTheDocument();
  });

  it("offers Locate me only when it can act, and reports the click", () => {
    const { rerender } = renderCard();
    expect(screen.queryByRole("button")).toBeNull();
    const onLocateMe = vi.fn();
    rerender(
      <LiveAirCard locationName="Delhi" locale="en" onLocateMe={onLocateMe}>
        x
      </LiveAirCard>,
    );
    fireEvent.click(screen.getByRole("button", { name: t("en", "locateMe") }));
    expect(onLocateMe).toHaveBeenCalledTimes(1);
  });

  it("explains why locating failed", () => {
    renderCard({ locateError: "Unable to retrieve location" });
    expect(screen.getByText("Unable to retrieve location")).toBeInTheDocument();
  });

  it("uses the selected language for its title", () => {
    renderCard({ locale: "te" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      t("te", "realTimeAirQuality"),
    );
  });
});

describe("<ActionStrip />", () => {
  const nextAfternoonStep = planResponseFixture.plan.routine.find((step) =>
    step.timeWindow.startsWith("04:00 PM"),
  );

  it("shows now, the next routine step and the best window", () => {
    render(
      <ActionStrip airQuality={airQualityFixture} plan={planResponseFixture.plan} locale="en" />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(within(items[0] as HTMLElement).getByText(t("en", "nowLabel"))).toBeInTheDocument();
    expect(screen.getByText(airQualityFixture.current.actionSentence)).toBeInTheDocument();
    expect(screen.getByText(nextAfternoonStep?.timeWindow ?? "")).toBeInTheDocument();
    expect(screen.getByText(nextAfternoonStep?.action ?? "")).toBeInTheDocument();
    expect(
      screen.getByText(`${t("en", "goOutBetween")} ${airQualityFixture.bestWindow?.label}`),
    ).toBeInTheDocument();
  });

  it("does not present an expired outdoor window or a morning step in the evening", () => {
    const evening = {
      ...airQualityFixture,
      current: { ...airQualityFixture.current, timestamp: "2026-11-19T17:30" },
    };
    render(<ActionStrip airQuality={evening} plan={planResponseFixture.plan} locale="en" />);
    expect(screen.getByText(/08:00 PM – Overnight/)).toBeInTheDocument();
    expect(screen.queryByText(t("en", "bestWindowLabel"))).toBeNull();
    expect(screen.queryByText(/06:00 AM – 10:00 AM/)).toBeNull();
  });

  it("picks the morning routine before sunrise", () => {
    const early = {
      ...airQualityFixture,
      current: { ...airQualityFixture.current, timestamp: "2026-11-19T05:30" },
    };
    render(<ActionStrip airQuality={early} plan={planResponseFixture.plan} locale="en" />);
    expect(screen.getByText(/06:00 AM – 10:00 AM/)).toBeInTheDocument();
    expect(screen.getByText(t("en", "bestWindowLabel"))).toBeInTheDocument();
  });

  it("shows only current advice after the final routine step", () => {
    const late = {
      ...airQualityFixture,
      current: { ...airQualityFixture.current, timestamp: "2026-11-19T23:30" },
    };
    render(<ActionStrip airQuality={late} plan={planResponseFixture.plan} locale="en" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText(t("en", "nowLabel"))).toBeInTheDocument();
  });

  it("makes the right-now sentence a heading, so the verdict is easy to jump to", () => {
    render(<ActionStrip airQuality={airQualityFixture} plan={null} locale="en" />);
    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveAttribute("id", "verdict-heading");
    expect(heading).toHaveTextContent(airQualityFixture.current.actionSentence);
  });

  it("leaves out the best-window card on a flat day with no cleaner stretch", () => {
    const flatDay = { ...airQualityFixture, bestWindow: undefined };
    render(<ActionStrip airQuality={flatDay} plan={planResponseFixture.plan} locale="en" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByText(t("en", "bestWindowLabel"))).toBeNull();
  });

  it("drops the routine card while there is no plan", () => {
    render(<ActionStrip airQuality={airQualityFixture} plan={null} locale="en" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText(t("en", "bestWindowLabel"))).toBeInTheDocument();
  });

  it("labels the cards in the selected language", () => {
    render(<ActionStrip airQuality={airQualityFixture} plan={null} locale="hi" />);
    expect(screen.getByText(t("hi", "nowLabel"))).toBeInTheDocument();
    expect(screen.getByText(t("hi", "bestWindowLabel"))).toBeInTheDocument();
  });
});

describe("<FamilyMoods />", () => {
  it("shows the mascot for good, poor and very poor air", () => {
    const { container } = render(<FamilyMoods locale="en" />);
    expect(screen.getByRole("heading", { name: t("en", "familyFeelsTitle") })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Good",
      "Poor",
      "Very poor",
    ]);
    const moods = [...container.querySelectorAll("svg[data-mood]")].map((svg) =>
      svg.getAttribute("data-mood"),
    );
    expect(moods).toEqual(["happy", "worried", "distressed"]);
  });

  it("describes itself in the selected language", () => {
    render(<FamilyMoods locale="hi" />);
    expect(screen.getByText(t("hi", "familyFeelsDesc"))).toBeInTheDocument();
  });
});
