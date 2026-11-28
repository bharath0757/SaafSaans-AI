import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeaderSearch } from "@/components/navigation/HeaderSearch";
import { t } from "@/i18n/dictionaries";

const pune = {
  id: 1,
  name: "Pune",
  admin1: "Maharashtra",
  country: "India",
  latitude: 18.5,
  longitude: 73.9,
};
const box = () => screen.getByRole("searchbox", { name: t("en", "searchAnyCity") });
const stubCities = (results: unknown[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ json: async () => ({ results }) })),
  );

afterEach(() => vi.unstubAllGlobals());

describe("<HeaderSearch />", () => {
  it("has an accessible name and placeholder", () => {
    render(<HeaderSearch locale="en" selectedName="Delhi" onSelect={vi.fn()} />);
    expect(box()).toHaveAttribute("placeholder", t("en", "searchAnyCity"));
  });

  it("uses the selected language", () => {
    render(<HeaderSearch locale="hi" selectedName="Delhi" onSelect={vi.fn()} />);
    expect(screen.getByRole("searchbox", { name: t("hi", "searchAnyCity") })).toBeInTheDocument();
  });

  it("offers suggestions, switches the place on a pick, then clears", async () => {
    stubCities([pune]);
    const onSelect = vi.fn();
    render(<HeaderSearch locale="en" selectedName="Delhi" onSelect={onSelect} />);
    fireEvent.change(box(), { target: { value: "pun" } });
    fireEvent.click(await screen.findByText(/Pune/));
    expect(onSelect).toHaveBeenCalledWith({ name: "Pune", latitude: 18.5, longitude: 73.9 });
    await waitFor(() => expect(box()).toHaveValue(""));
    expect(screen.queryByRole("list", { name: "City suggestions" })).toBeNull();
  });

  it("announces that it is searching", async () => {
    let release: (value: unknown) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise((resolve) => (release = resolve))),
    );
    render(<HeaderSearch locale="en" selectedName="Delhi" onSelect={vi.fn()} />);
    fireEvent.change(box(), { target: { value: "pun" } });
    expect(screen.getByRole("status")).toHaveTextContent(t("en", "searching"));
    release({ json: async () => ({ results: [] }) });
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });

  it("closes the suggestions with Escape", async () => {
    stubCities([pune]);
    render(<HeaderSearch locale="en" selectedName="Delhi" onSelect={vi.fn()} />);
    fireEvent.change(box(), { target: { value: "pun" } });
    await screen.findByText(/Pune/);
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(screen.queryByRole("list", { name: "City suggestions" })).toBeNull();
    expect(box()).toHaveValue("");
  });

  it("ignores other keys", async () => {
    stubCities([pune]);
    render(<HeaderSearch locale="en" selectedName="Delhi" onSelect={vi.fn()} />);
    fireEvent.change(box(), { target: { value: "pun" } });
    await screen.findByText(/Pune/);
    fireEvent.keyDown(box(), { key: "a" });
    expect(box()).toHaveValue("pun");
  });
});
