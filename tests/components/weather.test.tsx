import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { DashboardContent } from "@/components/dashboard/DashboardContent";
import { VerdictHero } from "@/components/dashboard/VerdictHero";
import { WeatherCard } from "@/components/dashboard/WeatherCard";
import { getAqiBand } from "@/domain/aqi";
import { t } from "@/i18n/dictionaries";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

const weather = { temperatureC: 23, humidityPct: 71, windKmh: 4 };

describe("<WeatherCard />", () => {
  it("shows temperature, humidity and wind", () => {
    render(<WeatherCard weather={weather} locale="en" />);
    expect(screen.getByRole("region", { name: t("en", "currentWeather") })).toBeInTheDocument();
    expect(screen.getByText("23°C")).toBeInTheDocument();
    expect(screen.getByText(/Humidity 71% · Wind 4 km\/h/)).toBeInTheDocument();
  });

  it("is labelled in the selected language", () => {
    render(<WeatherCard weather={weather} locale="hi" />);
    expect(screen.getByText(new RegExp(`${t("hi", "humidityLabel")} 71%`))).toBeInTheDocument();
    expect(screen.getByRole("region", { name: t("hi", "currentWeather") })).toBeInTheDocument();
  });

  it("has no serious axe violations", async () => {
    const { container } = render(<WeatherCard weather={weather} locale="en" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("weather on the hero", () => {
  const hero = (w?: typeof weather | null) =>
    render(<VerdictHero aqi={320} band={getAqiBand(320)} weather={w} />);

  it("is shown when available", () => {
    hero(weather);
    expect(screen.getByText("23°C")).toBeInTheDocument();
  });

  it.each([undefined, null])("is left out when it is %s", (value) => {
    hero(value);
    expect(screen.queryByText(/°C/)).toBeNull();
  });

  it("flows from the air-quality summary to the hero", () => {
    render(
      <DashboardContent
        airQuality={{ ...airQualityFixture, weather }}
        planData={planResponseFixture}
        locationName="Delhi"
        locale="en"
        onEditLocation={() => undefined}
        onEditRoutine={() => undefined}
      />,
    );
    expect(screen.getByText("23°C")).toBeInTheDocument();
  });
});
