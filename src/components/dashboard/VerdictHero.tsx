import type { AqiBand } from "@/domain/aqi";
import type { WeatherSummary } from "@/services/air-quality";
import type { AqiBandKey } from "@/design/tokens";
import { AqiLadder } from "@/components/AqiLadder";
import { Mascot } from "@/components/visual/Mascot";
import { Skyline } from "@/components/visual/Skyline";
import { WeatherCard } from "./WeatherCard";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";

type Props = {
  aqi: number;
  band: AqiBand;
  /** Fine and coarse particle readings in µg/m³, shown beside the band name. */
  pm25?: number;
  pm10?: number;
  /** Current weather, shown top right when available. */
  weather?: WeatherSummary | null;
  locale?: Locale;
  onChangeLocation?: () => void;
  onUpdateRoutine?: () => void;
};

const HERO_BACKGROUND: Record<AqiBandKey, string> = {
  good: "bg-hero-good",
  satisfactory: "bg-hero-satisfactory",
  moderate: "bg-hero-moderate",
  poor: "bg-hero-poor",
  veryPoor: "bg-hero-very-poor",
  severe: "bg-hero-severe",
};

const HERO_TEXT: Record<AqiBandKey, string> = {
  good: "text-hero-good",
  satisfactory: "text-hero-satisfactory",
  moderate: "text-hero-moderate",
  poor: "text-hero-poor",
  veryPoor: "text-hero-very-poor",
  severe: "text-hero-severe",
};

/** White pill with a pulsing dot. Its text takes the hero's own colour so it always contrasts. */
function LiveChip({ bandKey, locale }: { bandKey: AqiBandKey; locale: Locale }) {
  return (
    <p
      className={`inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wide ${HERO_TEXT[bandKey]}`}
    >
      <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-current" />
      {t(locale, "liveAqi")}
    </p>
  );
}

function PollutantLine({ pm25, pm10 }: { pm25?: number; pm10?: number }) {
  if (pm25 === undefined && pm10 === undefined) return null;
  return (
    <p className="text-sm font-bold">
      {pm25 !== undefined && <span>PM2.5 {Math.round(pm25)} µg/m³</span>}
      {pm25 !== undefined && pm10 !== undefined && <span aria-hidden="true"> · </span>}
      {pm10 !== undefined && <span>PM10 {Math.round(pm10)} µg/m³</span>}
    </p>
  );
}

const BUTTON_BASE =
  "inline-flex min-h-touch min-w-touch items-center justify-center rounded-full px-5 py-2 text-base font-bold transition hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

function VerdictActionButtons({
  onChangeLocation,
  onUpdateRoutine,
  locale,
}: Pick<Props, "onChangeLocation" | "onUpdateRoutine"> & { locale: Locale }) {
  if (!onChangeLocation && !onUpdateRoutine) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {onChangeLocation && (
        <button
          type="button"
          onClick={onChangeLocation}
          className={`${BUTTON_BASE} bg-white text-on-light hover:bg-white/90`}
        >
          {t(locale, "changeLocation")}
        </button>
      )}
      {onUpdateRoutine && (
        <button
          type="button"
          onClick={onUpdateRoutine}
          className={`${BUTTON_BASE} border-2 border-white text-white hover:bg-white/15`}
        >
          {t(locale, "updateRoutine")}
        </button>
      )}
    </div>
  );
}

/** Decorative backdrop: drifting clouds and a city skyline. */
function VerdictArt({ bandKey }: { bandKey: AqiBandKey }) {
  return (
    <div
      aria-hidden="true"
      data-band={bandKey}
      className="decorative pointer-events-none absolute inset-0"
    >
      <div className="animate-drift absolute right-[30%] top-6 h-14 w-48 rounded-full bg-white/10" />
      <div className="animate-drift absolute right-[8%] top-28 h-10 w-28 rounded-full bg-white/10 [animation-duration:26s]" />
      <Skyline className="absolute inset-x-0 bottom-0 h-24 w-full text-black/15" />
    </div>
  );
}

/**
 * The coloured reading card: live AQI, band, particle readings, scale and a mascot that
 * reacts to the air. The tint follows the AQI band.
 */
export function VerdictHero({
  aqi,
  band,
  pm25,
  pm10,
  weather,
  locale = "en",
  onChangeLocation,
  onUpdateRoutine,
}: Props) {
  return (
    <div
      className={`verdict-hero relative overflow-hidden rounded-card p-6 text-white md:p-9 ${HERO_BACKGROUND[band.key]}`}
    >
      <VerdictArt bandKey={band.key} />
      <div className="relative grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="space-y-5">
          <LiveChip bandKey={band.key} locale={locale} />
          <div aria-live="polite">
            <AqiLadder
              aqi={aqi}
              band={band}
              locale={locale}
              onHero
              detail={<PollutantLine pm25={pm25} pm10={pm10} />}
            />
          </div>
          <VerdictActionButtons
            onChangeLocation={onChangeLocation}
            onUpdateRoutine={onUpdateRoutine}
            locale={locale}
          />
        </div>
        <div className="flex flex-col items-start gap-6 md:items-end md:justify-self-end">
          {weather && <WeatherCard weather={weather} locale={locale} />}
          <Mascot
            band={band.key}
            size={170}
            className="absolute right-3 top-3 h-auto w-16 md:static md:w-[170px]"
          />
        </div>
      </div>
    </div>
  );
}
