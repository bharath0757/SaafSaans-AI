import type { WeatherSummary } from "@/services/air-quality";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";

type Props = {
  weather: WeatherSummary;
  locale: Locale;
};

/** Temperature, humidity and wind, on a white card that stays readable on every hero colour. */
export function WeatherCard({ weather, locale }: Props) {
  return (
    <section
      aria-label={t(locale, "currentWeather")}
      className="rounded-2xl bg-white px-5 py-4 text-on-light shadow-soft"
    >
      <p className="text-3xl font-extrabold tabular-nums">{weather.temperatureC}°C</p>
      <p className="mt-1 text-sm font-bold">
        {t(locale, "humidityLabel")} {weather.humidityPct}% · {t(locale, "windLabel")}{" "}
        {weather.windKmh} km/h
      </p>
    </section>
  );
}
