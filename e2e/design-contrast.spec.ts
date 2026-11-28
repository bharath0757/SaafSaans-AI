import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  getTestIp,
  interceptAirQuality,
  interceptPlan,
  mockGoodAqi,
  mockModerateAqi,
  mockPoorAqi,
  mockSatisfactoryAqi,
  mockSevereAqi,
  mockVeryPoorAqi,
} from "./fixtures/test-data";

/**
 * Real-browser accessibility check of the coloured verdict hero. Unit tests cannot measure
 * colour contrast (jsdom has no layout), so axe runs here for every AQI band in light and
 * dark mode, with and without reduced motion.
 */
const BANDS = [
  ["good", mockGoodAqi],
  ["satisfactory", mockSatisfactoryAqi],
  ["moderate", mockModerateAqi],
  ["poor", mockPoorAqi],
  ["veryPoor", mockVeryPoorAqi],
  ["severe", mockSevereAqi],
] as const;

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("Verdict hero accessibility (@design)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders({ "x-forwarded-for": getTestIp() });
  });

  for (const scheme of ["light", "dark"] as const) {
    for (const [band, summary] of BANDS) {
      test(`${band} air in ${scheme} mode has no WCAG A/AA violations`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await interceptAirQuality(page, summary);
        await interceptPlan(page);
        await page.goto("/");
        await expect(page.locator("h1")).toBeVisible();

        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        const problems = results.violations.map(
          (violation) =>
            `${violation.id} (${violation.impact}) at ${violation.nodes[0]?.target.join(" ")}`,
        );
        expect(problems).toEqual([]);
      });
    }
  }

  test("each page has exactly one banner, main and contentinfo landmark", async ({ page }) => {
    await interceptAirQuality(page, mockVeryPoorAqi);
    await interceptPlan(page);
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
  });

  test("reduced motion shows the final reading at once and stops ambient animation", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await interceptAirQuality(page, mockVeryPoorAqi);
    await interceptPlan(page);
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("p.tabular-nums span[aria-hidden='true']")).toHaveText(
      String(mockVeryPoorAqi.current.aqi),
    );
    const ambient = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity)
          .length,
    );
    expect(ambient).toBe(0);
  });

  test("the production CSP raises no violations on the redesigned page", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/content security policy|refused to/i.test(message.text()))
        violations.push(message.text());
    });
    await interceptAirQuality(page, mockSevereAqi);
    await interceptPlan(page);
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    expect(violations).toEqual([]);
  });
});
