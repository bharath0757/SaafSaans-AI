import type { AirQualitySummary } from "@/services/air-quality";
import type { PlanResponse } from "@/hooks/useDashboardData";
import type { Locale } from "@/i18n/dictionaries";
import { AlertBanner } from "./AlertBanner";
import { ActionStrip } from "./ActionStrip";
import { FamilyMoods } from "./FamilyMoods";
import { LiveAirCard } from "./LiveAirCard";
import { VerdictHero } from "./VerdictHero";
import { HourlyStrip } from "./HourlyStrip";
import { PlanTabs } from "./PlanTabs";
import { ImpactCards } from "./ImpactCards";
import { Reveal } from "@/components/visual/Reveal";

type Props = {
  airQuality: AirQualitySummary;
  planData: PlanResponse | null;
  locationName: string;
  locale: Locale;
  onEditLocation: () => void;
  onEditRoutine: () => void;
  onLocateMe?: () => void;
  locateError?: string | null;
};

/** The daily plan, then the impact numbers beside the mascot explainer. */
function PlanAndImpact({ planData, locale }: { planData: PlanResponse | null; locale: Locale }) {
  return (
    <>
      {planData && (
        <Reveal delayMs={300}>
          <PlanTabs plan={planData.plan} locale={locale} />
        </Reveal>
      )}
      <Reveal delayMs={400}>
        <div className="grid gap-6 md:grid-cols-2">
          {planData && <ImpactCards impact={planData.impact} locale={locale} />}
          <FamilyMoods locale={locale} />
        </div>
      </Reveal>
    </>
  );
}

/** Compose the dashboard: alert, live reading, action cards, hourly forecast, plan and impact. */
export function DashboardContent({
  airQuality,
  planData,
  locationName,
  locale,
  onEditLocation,
  onEditRoutine,
  onLocateMe,
  locateError,
}: Props) {
  const { current } = airQuality;

  return (
    <div className="space-y-6">
      <AlertBanner aqi={current.aqi} band={current.band} locale={locale} />
      <Reveal>
        <LiveAirCard
          locationName={locationName}
          timestamp={current.timestamp}
          isStale={airQuality.isStale}
          locale={locale}
          onLocateMe={onLocateMe}
          locateError={locateError}
        >
          <VerdictHero
            aqi={current.aqi}
            band={current.band}
            pm25={current.pm25}
            pm10={current.pm10}
            weather={airQuality.weather}
            locale={locale}
            onChangeLocation={onEditLocation}
            onUpdateRoutine={onEditRoutine}
          />
        </LiveAirCard>
      </Reveal>
      <Reveal delayMs={100}>
        <ActionStrip airQuality={airQuality} plan={planData?.plan ?? null} locale={locale} />
      </Reveal>
      <Reveal delayMs={200}>
        <HourlyStrip
          hourly={airQuality.hourly}
          bestWindow={airQuality.bestWindow}
          locale={locale}
        />
      </Reveal>
      <PlanAndImpact planData={planData} locale={locale} />
    </div>
  );
}
