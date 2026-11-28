import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { useDashboardData } from "@/hooks/useDashboardData";
import { t } from "@/i18n/dictionaries";
import { airQualityFixture, planResponseFixture } from "../helpers/dashboard-fixtures";

vi.mock("@/hooks/useDashboardData", () => ({ useDashboardData: vi.fn() }));
const hook = vi.mocked(useDashboardData);
const refetch = vi.fn();

type HookState = Partial<ReturnType<typeof useDashboardData>>;
const mockHook = (state: HookState) =>
  hook.mockReturnValue({
    airQuality: null,
    planData: null,
    loading: false,
    error: null,
    refetch,
    ...state,
  });

beforeEach(() => {
  localStorage.clear();
  refetch.mockClear();
});
afterEach(() => vi.clearAllMocks());

describe("home page states", () => {
  it("shows a loading skeleton while the first load is in flight", () => {
    mockHook({ loading: true });
    render(<HomePage />);
    expect(screen.getByRole("status", { name: t("en", "loading") })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("shows an error with retry and reset when nothing could be loaded", () => {
    mockHook({ error: "Could not reach the air-quality service" });
    render(<HomePage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not reach the air-quality service");
    fireEvent.click(screen.getByRole("button", { name: t("en", "retry") }));
    expect(refetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: t("en", "skipDefaults") }));
    expect(hook).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: "Delhi" }),
      expect.objectContaining({ commuteMode: "twoWheeler" }),
    );
  });

  it("renders nothing for the dashboard before any data exists", () => {
    mockHook({});
    render(<HomePage />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps showing cached data even if a refresh reports an error", () => {
    mockHook({ airQuality: airQualityFixture, planData: planResponseFixture, error: "offline" });
    render(<HomePage />);
    expect(screen.getByText(airQualityFixture.current.actionSentence)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t("en", "retry") })).toBeNull();
  });
});

describe("home page interactions", () => {
  beforeEach(() => mockHook({ airQuality: airQualityFixture, planData: planResponseFixture }));

  it("keeps the launcher's decorative emoji hidden from assistive technology", () => {
    render(<HomePage />);
    const launcher = screen.getByRole("button", { name: new RegExp(t("en", "askSaafSaans")) });
    expect(launcher.querySelector("span[aria-hidden='true']")).toHaveTextContent("💬");
  });

  it("opens the chat from the floating button", () => {
    render(<HomePage />);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(t("en", "askSaafSaans")) }));
    expect(screen.getByRole("dialog", { name: t("en", "chatTitle") })).toBeInTheDocument();
  });

  it("opens onboarding from the verdict card", () => {
    render(<HomePage />);
    fireEvent.click(screen.getByRole("button", { name: t("en", "changeLocation") }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("uses a previously saved location", () => {
    localStorage.setItem(
      "saafsaans_location",
      JSON.stringify({ name: "Pune", latitude: 18.5, longitude: 73.9 }),
    );
    render(<HomePage />);
    expect(hook).toHaveBeenCalledWith(expect.objectContaining({ name: "Pune" }), expect.anything());
  });

  it("falls back to defaults when saved data is corrupted", () => {
    localStorage.setItem("saafsaans_location", "{not json");
    localStorage.setItem("saafsaans_profile", "{not json");
    render(<HomePage />);
    expect(hook).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Delhi" }),
      expect.objectContaining({ commuteMode: "twoWheeler" }),
    );
  });
});
