import { useState } from "react";
import type { DayImpactSummary, ImpactMetrics } from "@/domain/impact";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";
import { ImpactTable } from "./ImpactTable";
import { ImpactDetails } from "./ImpactDetails";

type Props = {
  impact: DayImpactSummary;
  locale?: Locale;
};

function ImpactDoseBars({ central, locale }: { central: ImpactMetrics; locale: Locale }) {
  const maxDose = Math.max(central.personalDoseBeforeUg, central.personalDoseAfterUg, 50);
  const beforePct = Math.min(100, Math.round((central.personalDoseBeforeUg / maxDose) * 100));
  const afterPct = Math.min(100, Math.round((central.personalDoseAfterUg / maxDose) * 100));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex justify-between text-xs font-medium text-muted">
          <span>{t(locale, "beforeLabel")}</span>
          <span className="tabular-nums text-ink">{central.personalDoseBeforeUg} µg/day</span>
        </div>
        <div className="h-4 w-full overflow-hidden rounded-full bg-fog">
          <div
            className="visualization-bar animate-grow-x h-full rounded-full bg-muted"
            style={{ width: `${beforePct}%` }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-xs font-medium text-muted">
          <span>{t(locale, "afterLabel")}</span>
          <span className="tabular-nums font-semibold text-brand">
            {central.personalDoseAfterUg} µg/day
          </span>
        </div>
        <div className="h-4 w-full overflow-hidden rounded-full bg-fog">
          <div
            className="visualization-bar animate-grow-x h-full rounded-full bg-brand [animation-delay:250ms]"
            style={{ width: `${afterPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/** Before-and-after exposure and emissions cards for the day's plan. */
export function ImpactCards({ impact, locale = "en" }: Props) {
  const [showTable, setShowTable] = useState(false);
  const { central } = impact;

  return (
    <section
      aria-labelledby="impact-heading"
      className="space-y-4 rounded-card bg-paper p-6 shadow-soft"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="impact-heading" className="text-2xl font-bold text-ink">
            {t(locale, "impactTitle")}
          </h2>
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
        <ImpactTable impact={impact} locale={locale} />
      ) : (
        <ImpactDoseBars central={central} locale={locale} />
      )}

      <div className="flex flex-wrap items-baseline gap-x-3">
        <p aria-hidden="true" className="text-5xl font-extrabold tabular-nums text-brand">
          {central.doseReductionPct}%
        </p>
        <p className="text-base font-semibold text-muted">
          {central.doseReductionPct}% {t(locale, "impactHeadline")} (saves ~{central.doseSavedUg}{" "}
          µg/day)
        </p>
      </div>

      <ImpactDetails impact={impact} locale={locale} />
    </section>
  );
}
