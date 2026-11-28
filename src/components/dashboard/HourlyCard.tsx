import type { HourlyAqiPoint } from "@/services/air-quality";
import { getAqiBand } from "@/domain/aqi";
import { AqiBandIcon } from "@/components/icons/AqiBandIcon";
import { HOURLY_METRICS, metricValue, type HourlyMetric } from "./hourly-metrics";

type Props = {
  point: HourlyAqiPoint;
  isCleanest: boolean;
  /** Position in the strip; staggers the bar's entrance. */
  index?: number;
  /** Which reading to plot. Defaults to AQI. */
  metric?: HourlyMetric;
  /** The value that fills the bar completely. */
  scaleMax?: number;
};

const STAGGER_MS = 35;
const MIN_BAR_PERCENT = 4;
/** Height of the bar area in px; a bar's height is its share of this. */
const BAR_AREA_PX = 160;
const HOURS_IN_HALF_DAY = 12;
const DEFAULT_SCALE_MAX = 500;

/** 0-23 as 12-hour clock text: 0 is "12 AM", 12 is "12 PM". */
function formatHour(hour: number): string {
  const clockHour = hour % HOURS_IN_HALF_DAY === 0 ? HOURS_IN_HALF_DAY : hour % HOURS_IN_HALF_DAY;
  return `${clockHour} ${hour >= HOURS_IN_HALF_DAY ? "PM" : "AM"}`;
}

function describeHour(point: HourlyAqiPoint, metric: HourlyMetric, bandLabel: string): string {
  const info = HOURLY_METRICS.find((candidate) => candidate.id === metric);
  const value = metricValue(point, metric);
  const reading = info?.unit
    ? `${info.label} ${value} ${info.unit}`
    : `${info?.label ?? "AQI"} ${value}`;
  return `${formatHour(point.hour)}: ${reading}, ${bandLabel}`;
}

/**
 * One hour as a tall bar with its value above and the time below. The bar's colour is the
 * hour's AQI band, and the band's shape icon keeps the meaning readable without colour.
 */
export function HourlyCard({
  point,
  isCleanest,
  index = 0,
  metric = "aqi",
  scaleMax = DEFAULT_SCALE_MAX,
}: Props) {
  const band = getAqiBand(point.aqi);
  const value = metricValue(point, metric);
  const percent = Math.min(100, Math.max(MIN_BAR_PERCENT, Math.round((value / scaleMax) * 100)));

  return (
    <div
      aria-label={describeHour(point, metric, band.label)}
      className={`flex min-w-[56px] flex-1 flex-col items-center justify-end gap-1.5 rounded-2xl px-1 pb-2 pt-1 transition motion-reduce:transition-none ${
        isCleanest ? "bg-fog ring-2 ring-brand" : "hover:bg-fog"
      }`}
    >
      <div className="flex h-52 w-full flex-col items-center justify-end gap-1">
        <AqiBandIcon band={band.key} className="h-3.5 w-3.5 text-ink" title={band.label} />
        <span className="font-sans text-xs font-bold tabular-nums text-ink">{value}</span>
        <div
          className="visualization-bar animate-grow-y w-full rounded-t-xl"
          style={{
            height: `${Math.round((BAR_AREA_PX * percent) / 100)}px`,
            backgroundColor: band.color,
            animationDelay: `${index * STAGGER_MS}ms`,
          }}
        />
      </div>
      <span className="text-xs font-bold text-muted">{formatHour(point.hour)}</span>
      {isCleanest && (
        <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-paper">
          Best
        </span>
      )}
    </div>
  );
}
