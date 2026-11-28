import { expect, test, type Page } from "@playwright/test";
import {
  getTestIp,
  interceptAirQuality,
  interceptGeocode,
  interceptPlan,
  mockVeryPoorAqi,
} from "./fixtures/test-data";

/** The features added with the redesign: weather, gas pills, header search, Locate me, mobile nav. */
const WEATHER = { temperatureC: 23, humidityPct: 71, windKmh: 4 };

const withGases = {
  ...mockVeryPoorAqi,
  weather: WEATHER,
  hourly: mockVeryPoorAqi.hourly.map((hour, index) => ({
    ...hour,
    gases: { co: 400 + index, so2: 6, no2: 30, o3: 20 + index },
  })),
};

async function openDashboard(page: Page, summary: object = mockVeryPoorAqi) {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": getTestIp() });
  await interceptAirQuality(page, summary as typeof mockVeryPoorAqi);
  await interceptPlan(page);
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
}

test.describe("Redesign features (@design)", () => {
  test("shows the weather card when weather is available, and none when it is not", async ({
    page,
  }) => {
    await openDashboard(page, withGases);
    const card = page.getByRole("region", { name: "Current weather" });
    await expect(card).toContainText("23°C");
    await expect(card).toContainText("Humidity 71% · Wind 4 km/h");
  });

  test("leaves the weather card out when the API has no weather", async ({ page }) => {
    await openDashboard(page);
    await expect(page.getByRole("region", { name: "Current weather" })).toHaveCount(0);
  });

  test("offers gas pills only when the data has them, and switches the bars", async ({ page }) => {
    await openDashboard(page, withGases);
    const pills = page.getByRole("group", { name: "Show hourly values for" }).getByRole("button");
    await expect(pills).toHaveText(["AQI", "PM2.5", "PM10", "CO", "SO2", "NO2", "O3"]);
    await page.getByRole("button", { name: "O3", exact: true }).click();
    await expect(page.getByLabel(/^1 PM: O3 \d+ µg\/m³,/)).toBeVisible();
  });

  test("offers only AQI, PM2.5 and PM10 when there are no gas readings", async ({ page }) => {
    await openDashboard(page);
    const pills = page.getByRole("group", { name: "Show hourly values for" }).getByRole("button");
    await expect(pills).toHaveText(["AQI", "PM2.5", "PM10"]);
  });

  test("header search switches the whole dashboard to the chosen city", async ({ page }) => {
    await openDashboard(page);
    await interceptGeocode(page);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/air-quality")) requests.push(request.url());
    });
    await page.getByRole("searchbox", { name: "Search any city or locality" }).fill("Mumbai");
    await page.getByRole("button", { name: /Mumbai, Maharashtra/ }).click();
    await expect(page.getByRole("heading", { level: 1 }).locator("xpath=..")).toContainText(
      "Mumbai",
    );
    await expect.poll(() => requests.some((url) => url.includes("lat=19.07"))).toBe(true);
    await expect(page.getByRole("searchbox", { name: "Search any city or locality" })).toHaveValue(
      "",
    );
  });

  test("Locate me uses the device position, rounded to about 10 km", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 17.4567, longitude: 78.4321 });
    await openDashboard(page);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/air-quality")) requests.push(request.url());
    });
    await page.getByRole("button", { name: "Locate me" }).click();
    await expect
      .poll(() => requests.some((url) => url.includes("lat=17.5") && url.includes("lon=78.4")))
      .toBe(true);
    await expect(page.getByText("Current Location")).toBeVisible();
  });

  test("Locate me explains a refusal instead of failing silently", async ({ page, context }) => {
    await context.clearPermissions();
    await openDashboard(page);
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) =>
        fail?.({ code: 1, message: "denied" } as GeolocationPositionError);
    });
    await page.reload();
    await expect(page.locator("h1")).toBeVisible();
    await page.getByRole("button", { name: "Locate me" }).click();
    await expect(page.getByText("Unable to retrieve location")).toBeVisible();
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("the navigation links and search box are reachable", async ({ page }) => {
      await openDashboard(page);
      await expect(page.getByRole("link", { name: "Community Action Pack" })).toBeVisible();
      await expect(
        page.getByRole("searchbox", { name: "Search any city or locality" }),
      ).toBeVisible();
    });

    test("the page does not scroll sideways", async ({ page }) => {
      await openDashboard(page, withGases);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test("band names stay available to screen readers under the scale", async ({ page }) => {
      await openDashboard(page);
      await expect(page.getByText("Satisfactory", { exact: true })).toHaveCount(1);
      await expect(page.getByText("Satisfactory", { exact: true })).toBeAttached();
    });
  });
});

test("switching languages preserves Indic heading spacing and document language", async ({
  page,
}) => {
  await openDashboard(page);
  for (const locale of ["hi", "te"]) {
    await page
      .getByRole("navigation", { name: "Language" })
      .getByText(locale.toUpperCase(), { exact: true })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("main").locator("..")).toHaveAttribute("lang", locale);
    await expect(page.locator("h1")).toHaveCSS("letter-spacing", "normal");
  }
});
