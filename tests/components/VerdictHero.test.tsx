import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { VerdictHero } from "@/components/dashboard/VerdictHero";
import { getAqiBand } from "@/domain/aqi";
import { t } from "@/i18n/dictionaries";

describe("VerdictHero", () => {
  it("shows the live reading, band, particle readings and the scale", () => {
    render(<VerdictHero aqi={320} band={getAqiBand(320)} pm25={186.4} pm10={301} />);

    expect(screen.getByText(t("en", "liveAqi"))).toBeInTheDocument();
    expect(screen.getByText("Air quality index 320")).toBeInTheDocument();
    expect(screen.getByText(t("en", "aqiIndia"))).toBeInTheDocument();
    expect(screen.getAllByText("Very poor").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("PM2.5 186 µg/m³")).toBeInTheDocument();
    expect(screen.getByText("PM10 301 µg/m³")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /scale from 0 to 500/i })).toBeInTheDocument();
  });

  it("shows only the particle readings it was given", () => {
    const { rerender } = render(<VerdictHero aqi={120} band={getAqiBand(120)} pm25={55} />);
    expect(screen.getByText("PM2.5 55 µg/m³")).toBeInTheDocument();
    expect(screen.queryByText(/PM10/)).toBeNull();
    rerender(<VerdictHero aqi={120} band={getAqiBand(120)} pm10={90} />);
    expect(screen.getByText("PM10 90 µg/m³")).toBeInTheDocument();
    expect(screen.queryByText(/PM2\.5/)).toBeNull();
    rerender(<VerdictHero aqi={120} band={getAqiBand(120)} />);
    expect(screen.queryByText(/µg\/m³/)).toBeNull();
  });

  it("labels the live chip and reading in the selected language", () => {
    render(<VerdictHero aqi={120} band={getAqiBand(120)} locale="hi" />);
    expect(screen.getByText(t("hi", "liveAqi"))).toBeInTheDocument();
    expect(screen.getByText(t("hi", "aqiIndia"))).toBeInTheDocument();
  });

  it("handles change location and update routine callbacks", async () => {
    const user = userEvent.setup();
    const onChangeLoc = vi.fn();
    const onUpdateRoutine = vi.fn();
    render(
      <VerdictHero
        aqi={120}
        band={getAqiBand(120)}
        onChangeLocation={onChangeLoc}
        onUpdateRoutine={onUpdateRoutine}
      />,
    );

    await user.click(screen.getByRole("button", { name: /change location/i }));
    await user.click(screen.getByRole("button", { name: /update routine/i }));
    expect(onChangeLoc).toHaveBeenCalledTimes(1);
    expect(onUpdateRoutine).toHaveBeenCalledTimes(1);
  });

  it("shows only the controls it has handlers for", () => {
    const { rerender } = render(<VerdictHero aqi={120} band={getAqiBand(120)} />);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<VerdictHero aqi={120} band={getAqiBand(120)} onUpdateRoutine={() => undefined} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /update routine/i })).toBeInTheDocument();
  });

  it("has no serious axe violations", async () => {
    const { container } = render(
      <VerdictHero aqi={80} band={getAqiBand(80)} pm25={30} pm10={60} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
