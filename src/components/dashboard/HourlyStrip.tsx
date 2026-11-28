import { useState, useRef } from "react";
import type { HourlyAqiPoint, BestOutdoorWindow } from "@/services/air-quality";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";
import { HourlyCard } from "./HourlyCard";
import { availableMetrics, metricScaleMax, type HourlyMetric } from "./hourly-metrics";
import { HourlyTable } from "./HourlyTable";

type Props = {
  hourly: HourlyAqiPoint[];
  bestWindow?: BestOutdoorWindow;
  locale?: Locale;
};

function HourlyScrollContainer({
  hourly,
  bestWindow,
  locale,
  metric,
}: {
  hourly: HourlyAqiPoint[];
  bestWindow?: BestOutdoorWindow;
  locale: Locale;
  metric: HourlyMetric;
}) {
  const scaleMax = metricScaleMax(hourly, metric);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      containerRef.current?.scrollBy({ left: 150, behavior: "smooth" });
    } else if (e.key === "ArrowLeft") {
      containerRef.current?.scrollBy({ left: -150, behavior: "smooth" });
    }
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="toolbar"
      aria-label={t(locale, "hourlyForecast")}
      onKeyDown={handleKeyDown}
      className="flex gap-1 overflow-x-auto pb-2 pt-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
    >
      {hourly.map((pt, index) => {
        const isCleanest =
          Boolean(bestWindow) &&
          pt.hour >= (bestWindow?.startHour ?? -1) &&
          pt.hour < (bestWindow?.endHour ?? -1);
        return (
          <HourlyCard
            key={pt.hour}
            point={pt}
            isCleanest={isCleanest}
            index={index}
            metric={metric}
            scaleMax={scaleMax}
          />
        );
      })}
    </div>
  );
}

/** Pills that choose which reading the bars show. */
function MetricPills({
  metrics,
  metric,
  onChange,
  locale,
}: {
  metrics: ReturnType<typeof availableMetrics>;
  metric: HourlyMetric;
  onChange: (next: HourlyMetric) => void;
  locale: Locale;
}) {
  return (
    <div role="group" aria-label={t(locale, "hourlyMetricLabel")} className="flex flex-wrap gap-2">
      {metrics.map((info) => (
        <button
          key={info.id}
          type="button"
          aria-pressed={metric === info.id}
          onClick={() => onChange(info.id)}
          className={`min-h-touch rounded-full border-2 px-4 py-1.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none ${
            metric === info.id
              ? "border-brand bg-brand text-paper"
              : "border-line bg-paper text-ink hover:border-brand"
          }`}
        >
          {info.label}
        </button>
      ))}
    </div>
  );
}

/** Scrollable strip of hourly AQI cards that also marks the best outdoor window. */
export function HourlyStrip({ hourly, bestWindow, locale = "en" }: Props) {
  const [showTable, setShowTable] = useState(false);
  const [metric, setMetric] = useState<HourlyMetric>("aqi");

  return (
    <section
      aria-labelledby="hourly-forecast-heading"
      className="space-y-4 rounded-card bg-paper p-6 shadow-soft"
    >
      <MetricPills
        metrics={availableMetrics(hourly)}
        metric={metric}
        onChange={setMetric}
        locale={locale}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="hourly-forecast-heading" className="text-2xl font-bold text-ink">
            {t(locale, "hourlyForecast")}
          </h2>
          {bestWindow && (
            <p className="text-sm font-semibold text-muted">
              {t(locale, "cleanestWindow")}:{" "}
              <span className="font-bold text-brand">{bestWindow.label}</span> (Avg AQI{" "}
              {bestWindow.avgAqi})
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="rounded-control border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-fog focus-visible:outline focus-visible:outline-brand"
        >
          {showTable ? t(locale, "showCards") : t(locale, "showTable")}
        </button>
      </div>

      {showTable ? (
        <HourlyTable hourly={hourly} bestWindow={bestWindow} locale={locale} />
      ) : (
        <HourlyScrollContainer
          hourly={hourly}
          bestWindow={bestWindow}
          locale={locale}
          metric={metric}
        />
      )}
    </section>
  );
}
