import type { ReactNode } from "react";
import { listAqiBands, aqiLadderPosition, type AqiBand } from "@/domain/aqi";
import { AqiBandIcon } from "@/components/icons/AqiBandIcon";
import { useCountUp } from "@/hooks/useCountUp";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";

type Props = {
  aqi: number;
  band: AqiBand;
  locale?: Locale;
  /** When true, skip CSS transition (prefers-reduced-motion / SSR). */
  reduceMotion?: boolean;
  /** Render in white for use on the coloured verdict hero. */
  onHero?: boolean;
  /** Extra detail shown beside the band name, for example the PM2.5 and PM10 readings. */
  detail?: ReactNode;
};

type Bands = ReturnType<typeof listAqiBands>;

const KNOB_HALF_WIDTH_PX = 10;

type ScaleBarProps = {
  aqi: number;
  band: AqiBand;
  position: number;
  bands: Bands;
  reduceMotion: boolean;
  onHero: boolean;
};

function LadderScaleBar({ aqi, band, position, bands, reduceMotion, onHero }: ScaleBarProps) {
  const transitionClass = reduceMotion
    ? ""
    : "transition-[left] duration-700 ease-out motion-reduce:transition-none";
  const knobClass = onHero ? "bg-white ring-ink" : "bg-paper ring-ink";

  return (
    <div
      className="relative h-3 w-full"
      role="img"
      aria-label={`AQI ${aqi}, ${band.label}, on a scale from 0 to 500`}
    >
      <div
        className={`absolute inset-0 flex overflow-hidden rounded-full ${onHero ? "ring-2 ring-white/70" : ""}`}
      >
        {bands.map((b) => (
          <div
            key={b.key}
            className="visualization-bar h-full flex-1"
            style={{ backgroundColor: b.color }}
            title={`${b.label} ${b.min}–${b.max}`}
          />
        ))}
      </div>
      <div
        className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full shadow-soft ring-4 ${knobClass} ${transitionClass}`}
        style={{ left: `calc(${position}% - ${KNOB_HALF_WIDTH_PX}px)` }}
      />
    </div>
  );
}

/** Band names under the scale. Each carries its own shape icon so colour is never the only cue. */
function LadderLabels({ bands, onHero }: { bands: Bands; onHero: boolean }) {
  return (
    <ol className={`mt-3 flex gap-1 ${onHero ? "text-white" : "text-muted"}`}>
      {bands.map((b) => (
        <li
          key={b.key}
          title={`${b.min}–${b.max}`}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center"
        >
          <AqiBandIcon band={b.key} className="h-3 w-3" />
          <p className="sr-only text-xs font-bold leading-tight sm:not-sr-only">{b.label}</p>
        </li>
      ))}
    </ol>
  );
}

function LadderReading({
  aqi,
  band,
  locale,
  detail,
  onHero,
}: Required<Pick<Props, "locale" | "onHero">> & Pick<Props, "aqi" | "band" | "detail">) {
  const shown = useCountUp(aqi);
  const numberClass = onHero ? "text-7xl font-extrabold md:text-[7rem]" : "text-3xl font-semibold";

  return (
    <div>
      <div className="flex items-end gap-3">
        <p className={`font-sans tabular-nums leading-none ${numberClass}`}>
          <span className="sr-only">Air quality index {aqi}</span>
          <span aria-hidden="true">{shown}</span>
        </p>
        <p className="pb-2 text-sm font-bold">{t(locale, "aqiIndia")}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <p
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xl font-bold md:text-2xl ${onHero ? "bg-black/25" : "bg-fog"}`}
        >
          <AqiBandIcon band={band.key} className="h-5 w-5" title={band.label} />
          <span>{band.label}</span>
        </p>
        {detail}
      </div>
    </div>
  );
}

/**
 * Signature AQI ladder: animated reading, band chip, scale bar with a position knob and the
 * band names with their shape icons.
 */
export function AqiLadder({
  aqi,
  band,
  locale = "en",
  reduceMotion = false,
  onHero = false,
  detail,
}: Props) {
  const bands = listAqiBands();
  const position = aqiLadderPosition(aqi) * 100;

  return (
    <div className={`w-full max-w-xl ${onHero ? "text-white" : "text-ink"}`}>
      <LadderReading aqi={aqi} band={band} locale={locale} detail={detail} onHero={onHero} />
      <div className="mt-8">
        <LadderScaleBar
          aqi={aqi}
          band={band}
          position={position}
          bands={bands}
          reduceMotion={reduceMotion}
          onHero={onHero}
        />
        <LadderLabels bands={bands} onHero={onHero} />
      </div>
    </div>
  );
}
