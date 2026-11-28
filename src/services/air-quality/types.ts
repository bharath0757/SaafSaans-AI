/**
 * Types and Zod schemas for Open-Meteo Air Quality service.
 */

import { z } from "zod";
import type { AqiBandKey } from "@/design/tokens";
import type { AqiBand } from "@/domain/aqi";

/** Gas readings (µg/m³) that Open-Meteo reports per hour, keyed by the short name we use. */
export const GAS_FIELDS = {
  co: "carbon_monoxide",
  so2: "sulphur_dioxide",
  no2: "nitrogen_dioxide",
  o3: "ozone",
} as const;

export type GasKey = keyof typeof GAS_FIELDS;

export const AIR_QUALITY_ATTRIBUTION = "Air quality and weather data by Open-Meteo.com (CC BY 4.0)";

export const openMeteoResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  current: z
    .object({
      time: z.string().optional(),
      pm2_5: z.number().nullable().optional(),
      pm10: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z.object({
    time: z.array(z.string()),
    pm2_5: z.array(z.number().nullable()),
    pm10: z.array(z.number().nullable()),
    carbon_monoxide: z.array(z.number().nullable()).optional(),
    sulphur_dioxide: z.array(z.number().nullable()).optional(),
    nitrogen_dioxide: z.array(z.number().nullable()).optional(),
    ozone: z.array(z.number().nullable()).optional(),
  }),
});

export type OpenMeteoResponse = z.infer<typeof openMeteoResponseSchema>;

export type HourlyAqiPoint = {
  time: string;
  hour: number;
  pm25: number;
  pm10: number;
  aqi: number;
  bandKey: AqiBandKey;
  /** Gas readings for this hour, when the provider supplied them. */
  gases?: Readonly<Partial<Record<GasKey, number>>>;
};

/** Current weather shown beside the air-quality reading. */
export type WeatherSummary = {
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
};

export type BestOutdoorWindow = {
  startHour: number;
  endHour: number;
  label: string;
  avgAqi: number;
};

export type AirQualitySummary = {
  coordinates: { latitude: number; longitude: number };
  current: {
    aqi: number;
    band: AqiBand;
    pm25: number;
    pm10: number;
    dominant: "pm25" | "pm10" | "none";
    actionSentence: string;
    timestamp: string;
  };
  hourly: HourlyAqiPoint[];
  /** Absent on a flat day with no cleaner stretch to recommend. */
  bestWindow?: BestOutdoorWindow;
  attribution: string;
  isStale: boolean;
  /** Current weather, added by the API route when available. */
  weather?: WeatherSummary | null;
};
