import { MAX_AQI } from "@/domain/aqi";
import type { GasKey, HourlyAqiPoint } from "@/services/air-quality/types";

export type HourlyMetric = "aqi" | "pm25" | "pm10" | GasKey;

export type HourlyMetricInfo = {
  id: HourlyMetric;
  /** Short name shown on the pill and in each bar's label. */
  label: string;
  /** Unit appended in spoken labels; empty for the unitless AQI. */
  unit: string;
};

export const HOURLY_METRICS: readonly HourlyMetricInfo[] = [
  { id: "aqi", label: "AQI", unit: "" },
  { id: "pm25", label: "PM2.5", unit: "µg/m³" },
  { id: "pm10", label: "PM10", unit: "µg/m³" },
  { id: "co", label: "CO", unit: "µg/m³" },
  { id: "so2", label: "SO2", unit: "µg/m³" },
  { id: "no2", label: "NO2", unit: "µg/m³" },
  { id: "o3", label: "O3", unit: "µg/m³" },
];

/** The reading to plot for one hour. */
export function metricValue(point: HourlyAqiPoint, metric: HourlyMetric): number {
  if (metric === "aqi") return point.aqi;
  if (metric === "pm25") return Math.round(point.pm25);
  if (metric === "pm10") return Math.round(point.pm10);
  return point.gases?.[metric] ?? 0;
}

/** True when at least one hour carries a reading for the metric. AQI and particles always do. */
function hasReadings(points: readonly HourlyAqiPoint[], metric: HourlyMetric): boolean {
  if (metric === "aqi" || metric === "pm25" || metric === "pm10") return true;
  return points.some((point) => point.gases?.[metric] !== undefined);
}

/** The metrics worth offering: gases only appear when the provider supplied them. */
export function availableMetrics(points: readonly HourlyAqiPoint[]): readonly HourlyMetricInfo[] {
  return HOURLY_METRICS.filter((info) => hasReadings(points, info.id));
}

/**
 * The value that fills a bar. AQI always uses the full 0-500 scale so bars stay comparable with
 * the ladder; particle readings use the tallest hour of the day, so differences stay visible.
 */
export function metricScaleMax(points: readonly HourlyAqiPoint[], metric: HourlyMetric): number {
  if (metric === "aqi") return MAX_AQI;
  return Math.max(1, ...points.map((point) => metricValue(point, metric)));
}
