import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

describe("OnboardingWizard", () => {
  it("navigates through 3 steps and saves profile on finish", async () => {
    const user = userEvent.setup();
    const handleComplete = vi.fn();

    render(<OnboardingWizard locale="en" onComplete={handleComplete} />);

    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText(/search a city/i)).toBeInTheDocument();

    const nextBtn = screen.getByRole("button", { name: "Next" });
    await user.click(nextBtn);

    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText(/children in home/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText(/primary commute mode/i)).toBeInTheDocument();

    const saveBtn = screen.getByRole("button", { name: /save and view plan/i });
    await user.click(saveBtn);

    expect(handleComplete).toHaveBeenCalledTimes(1);
  });

  it("completes immediately when skip button is clicked", async () => {
    const user = userEvent.setup();
    const handleComplete = vi.fn();

    render(<OnboardingWizard locale="en" onComplete={handleComplete} />);

    const skipBtn = screen.getByRole("button", { name: /use defaults/i });
    await user.click(skipBtn);

    expect(handleComplete).toHaveBeenCalledTimes(1);
    expect(handleComplete).toHaveBeenCalledWith(
      expect.objectContaining({ commuteMode: "twoWheeler" }),
      expect.objectContaining({ name: "Delhi" }),
    );
  });

  it("ignores city search responses from superseded and cleared queries", async () => {
    function pendingResponse() {
      let resolve!: (response: Response) => void;
      const promise = new Promise<Response>((complete) => {
        resolve = complete;
      });
      return { promise, resolve };
    }

    const older = pendingResponse();
    const newer = pendingResponse();
    const cleared = pendingResponse();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise)
      .mockReturnValueOnce(cleared.promise);
    const cityResponse = (name: string) =>
      new Response(
        JSON.stringify({
          results: [{ id: 1, name, latitude: 28.6, longitude: 77.2, country: "India" }],
        }),
      );

    try {
      render(<OnboardingWizard locale="en" onComplete={vi.fn()} />);
      const search = screen.getByRole("searchbox");
      fireEvent.change(search, { target: { value: "De" } });
      fireEvent.change(search, { target: { value: "Delhi" } });

      await act(async () => newer.resolve(cityResponse("Delhi")));
      await act(async () => older.resolve(cityResponse("Dehradun")));
      expect(screen.getByRole("button", { name: "Delhi (India)" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /dehradun/i })).not.toBeInTheDocument();

      fireEvent.change(search, { target: { value: "Pune" } });
      fireEvent.change(search, { target: { value: "" } });
      expect(screen.queryByText("Searching...")).not.toBeInTheDocument();
      await act(async () => cleared.resolve(cityResponse("Pune")));
      expect(screen.queryByRole("list", { name: "City suggestions" })).not.toBeInTheDocument();
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("has no serious axe violations", async () => {
    const { container } = render(<OnboardingWizard locale="en" onComplete={vi.fn()} />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
