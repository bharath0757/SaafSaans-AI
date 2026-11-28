import type { ReactNode } from "react";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";
import { formatObservationTime } from "@/lib/format-time";

type Props = {
  locationName: string;
  timestamp?: string;
  isStale?: boolean;
  locale: Locale;
  /** Reads the device position and switches the dashboard to it. */
  onLocateMe?: () => void;
  /** Why locating failed, shown under the title. */
  locateError?: string | null;
  children: ReactNode;
};

/**
 * White card that frames the live reading: the page's h1, the place and time, a "Locate me"
 * button, and the coloured hero passed in as children.
 */
export function LiveAirCard({
  locationName,
  timestamp,
  isStale = false,
  locale,
  onLocateMe,
  locateError,
  children,
}: Props) {
  return (
    <section
      aria-labelledby="live-heading"
      className="rounded-card bg-paper p-5 shadow-soft md:p-7"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 id="live-heading" className="text-3xl font-bold tracking-tight text-ink">
            {t(locale, "realTimeAirQuality")}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold text-muted">
            <span>{locationName}</span>
            {timestamp && <span>· {formatObservationTime(timestamp, locale)}</span>}
            {isStale && (
              <span className="rounded-full bg-fog px-3 py-0.5 text-xs font-bold text-saffron">
                {t(locale, "staleNotice")}
              </span>
            )}
          </p>
          {locateError && <p className="text-sm font-semibold text-saffron">{locateError}</p>}
        </div>
        {onLocateMe && (
          <button
            type="button"
            onClick={onLocateMe}
            className="inline-flex min-h-touch items-center justify-center rounded-full border-2 border-line bg-paper px-5 py-2 text-sm font-bold text-ink transition hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
          >
            {t(locale, "locateMe")}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
