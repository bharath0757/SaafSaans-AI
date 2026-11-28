import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { AppShell } from "@/components/AppShell";
import type { Locale } from "@/i18n/dictionaries";

it("keeps the document and its content in the selected language", () => {
  const shell = (locale: Locale) => <AppShell locale={locale}>Plan</AppShell>;
  const { rerender } = render(shell("en"));
  for (const locale of ["hi", "te", "en"] as const) {
    rerender(shell(locale));
    expect(document.documentElement.lang).toBe(locale);
    expect(screen.getByRole("main").closest("[lang]")).toHaveAttribute("lang", locale);
  }
});
