import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DashboardContent } from "@/components/dashboard/DashboardContent";
import { t } from "@/i18n/dictionaries";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

const renderContent = (overrides: Partial<Parameters<typeof DashboardContent>[0]> = {}) => {
  const props = {
    airQuality: airQualityFixture,
    planData: planResponseFixture,
    locationName: "Delhi",
    locale: "en" as const,
    onEditLocation: vi.fn(),
    onEditRoutine: vi.fn(),
    ...overrides,
  };
  render(<DashboardContent {...props} />);
  return props;
};

describe("<DashboardContent />", () => {
  it("shows the verdict, the hourly strip and the plan for the chosen place", () => {
    renderContent();
    expect(screen.getByText("Delhi")).toBeInTheDocument();
    expect(screen.getByText(airQualityFixture.current.actionSentence)).toBeInTheDocument();
    expect(screen.getByText(planResponseFixture.plan.headline)).toBeInTheDocument();
  });

  it("shows only the air-quality sections while the plan is not available", () => {
    renderContent({ planData: null });
    expect(screen.getByText(airQualityFixture.current.actionSentence)).toBeInTheDocument();
    expect(screen.queryByText(planResponseFixture.plan.headline)).toBeNull();
  });

  it("lets the user change location or update their routine", () => {
    const props = renderContent();
    fireEvent.click(screen.getByRole("button", { name: t("en", "changeLocation") }));
    fireEvent.click(screen.getByRole("button", { name: t("en", "updateRoutine") }));
    expect(props.onEditLocation).toHaveBeenCalledTimes(1);
    expect(props.onEditRoutine).toHaveBeenCalledTimes(1);
  });

  it("still renders everything on a flat day with no best window", () => {
    renderContent({ airQuality: { ...airQualityFixture, bestWindow: undefined } });
    expect(screen.getByText(airQualityFixture.current.actionSentence)).toBeInTheDocument();
    expect(screen.queryByText(/Cleanest window:/i)).toBeNull();
    expect(screen.getByRole("toolbar")).toBeInTheDocument();
  });

  it("flags stale data to the user", () => {
    renderContent({ airQuality: { ...airQualityFixture, isStale: true } });
    expect(screen.getByText(t("en", "staleNotice"))).toBeInTheDocument();
  });
});
