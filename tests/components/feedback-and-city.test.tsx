import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorState } from "@/components/feedback/ErrorState";
import { OfflineNotice } from "@/components/feedback/OfflineNotice";
import { CitySearchResults } from "@/components/onboarding/CitySearchResults";
import { t } from "@/i18n/dictionaries";

describe("<ErrorState />", () => {
  it("shows the given message in an alert", () => {
    render(<ErrorState message="Could not load Pune" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load Pune");
  });

  it("falls back to a friendly default message", () => {
    render(<ErrorState />);
    expect(screen.getByRole("alert")).toHaveTextContent(t("en", "heroFallback"));
  });

  it("offers retry and reset actions only when handlers are supplied", () => {
    const { rerender } = render(<ErrorState />);
    expect(screen.queryByRole("button")).toBeNull();
    const onRetry = vi.fn();
    const onReset = vi.fn();
    rerender(<ErrorState onRetry={onRetry} onResetToDefault={onReset} />);
    fireEvent.click(screen.getByRole("button", { name: t("en", "retry") }));
    fireEvent.click(screen.getByRole("button", { name: t("en", "skipDefaults") }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("renders in the selected language", () => {
    render(<ErrorState locale="hi" />);
    expect(screen.getByRole("heading")).toHaveTextContent(t("hi", "error"));
  });
});

describe("<OfflineNotice />", () => {
  afterEach(() => vi.restoreAllMocks());

  const setOnline = (online: boolean) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
    act(() => {
      window.dispatchEvent(new Event(online ? "online" : "offline"));
    });
  };

  it("renders nothing while online", () => {
    render(<OfflineNotice />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("announces when the connection drops and hides again when it returns", () => {
    render(<OfflineNotice />);
    setOnline(false);
    expect(screen.getByRole("status")).toHaveTextContent(t("en", "offlineBanner"));
    setOnline(true);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("<CitySearchResults />", () => {
  const results = [
    { id: 1, name: "Delhi", admin1: "Delhi", country: "India", latitude: 28.7, longitude: 77.2 },
    { id: 2, name: "Pune", country: "India", latitude: 18.5, longitude: 73.9 },
  ];

  it("renders nothing for an empty result list", () => {
    const { container } = render(
      <CitySearchResults results={[]} selectedName="" onSelect={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("lists each city with its region and country", () => {
    render(<CitySearchResults results={results} selectedName="" onSelect={vi.fn()} />);
    expect(screen.getByRole("list", { name: "City suggestions" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByText(/Pune/)).toHaveTextContent("(India)");
  });

  it("reports the chosen city as a location", () => {
    const onSelect = vi.fn();
    render(<CitySearchResults results={results} selectedName="Delhi" onSelect={onSelect} />);
    fireEvent.click(screen.getByText(/Pune/));
    expect(onSelect).toHaveBeenCalledWith({ name: "Pune", latitude: 18.5, longitude: 73.9 });
  });
});
