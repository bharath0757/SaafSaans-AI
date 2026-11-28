import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepLocation } from "@/components/onboarding/StepLocation";
import { t } from "@/i18n/dictionaries";

const here = { name: "Delhi", latitude: 28.6, longitude: 77.2 };
const renderStep = (onLocationChange = vi.fn()) => {
  render(<StepLocation locale="en" location={here} onLocationChange={onLocationChange} />);
  return onLocationChange;
};
const geolocation = (impl: Geolocation["getCurrentPosition"] | undefined) =>
  Object.defineProperty(navigator, "geolocation", {
    value: impl && { getCurrentPosition: impl },
    configurable: true,
  });

afterEach(() => {
  vi.unstubAllGlobals();
  geolocation(undefined);
});

describe("current location", () => {
  it("shows the selected place and the privacy note", () => {
    renderStep();
    expect(screen.getByText("Delhi")).toBeInTheDocument();
    expect(screen.getByText(t("en", "privacyNote"))).toBeInTheDocument();
  });

  it("reports an unsupported browser", () => {
    renderStep();
    fireEvent.click(screen.getByRole("button", { name: t("en", "useLocation") }));
    expect(screen.getByText(/not supported/i)).toBeInTheDocument();
  });

  it("rounds the device position to one decimal place (about 10 km)", () => {
    geolocation((ok: PositionCallback) =>
      ok({ coords: { latitude: 17.4567, longitude: 78.4321 } } as GeolocationPosition),
    );
    const onChange = renderStep();
    fireEvent.click(screen.getByRole("button", { name: t("en", "useLocation") }));
    expect(onChange).toHaveBeenCalledWith({
      name: "Current Location",
      latitude: 17.5,
      longitude: 78.4,
    });
  });

  it("explains when the position cannot be read", () => {
    geolocation((_ok: PositionCallback, fail: PositionErrorCallback) =>
      fail({} as GeolocationPositionError),
    );
    renderStep();
    fireEvent.click(screen.getByRole("button", { name: t("en", "useLocation") }));
    expect(screen.getByText("Unable to retrieve location")).toBeInTheDocument();
  });
});

describe("city search", () => {
  const search = (value: string) =>
    fireEvent.change(screen.getByLabelText(t("en", "searchCity")), { target: { value } });

  it("does not search for fewer than two characters", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderStep();
    search("p");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists matches and applies the one the user picks, then clears the box", async () => {
    const city = { id: 1, name: "Pune", country: "India", latitude: 18.5, longitude: 73.9 };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({ results: [city] }) })),
    );
    const onChange = renderStep();
    search("pun");
    fireEvent.click(await screen.findByText(/Pune/));
    expect(onChange).toHaveBeenCalledWith({ name: "Pune", latitude: 18.5, longitude: 73.9 });
    await waitFor(() => expect(screen.getByLabelText(t("en", "searchCity"))).toHaveValue(""));
    expect(screen.queryByRole("list", { name: "City suggestions" })).toBeNull();
  });

  it("shows no suggestions when the search request fails or has no results key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    renderStep();
    search("delhi");
    await waitFor(() => expect(screen.queryByText(t("en", "searching"))).toBeNull());
    expect(screen.queryByRole("list", { name: "City suggestions" })).toBeNull();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({}) })),
    );
    search("mumbai");
    await waitFor(() => expect(screen.queryByText(t("en", "searching"))).toBeNull());
    expect(screen.queryByRole("list", { name: "City suggestions" })).toBeNull();
  });
});
