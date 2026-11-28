import type { AirQualitySummary } from "@/services/air-quality";
import type { PlanOutput } from "@/services/llm/types";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";

type Props = {
  airQuality: AirQualitySummary;
  plan: PlanOutput | null;
  locale: Locale;
};

type ActionItem = {
  key: string;
  label: string;
  text: string;
  /** "alert" labels use the rose colour; "info" labels use the brand colour. */
  tone: "alert" | "info";
};

/** Forecast timestamps use the selected city's local clock (Open-Meteo timezone). */
function readingMinute(timestamp: string): number | null {
  const match = /T(\d{2}):(\d{2})/.exec(timestamp);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

function routineStartMinute(label: string): number | null {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(label);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  return ((hour % 12) + (match[3]?.toUpperCase() === "PM" ? 12 : 0)) * 60 + minute;
}

/** The three things to do first: right now, the next routine step, and the best time to go out. */
function buildItems({ airQuality, plan, locale }: Props): ActionItem[] {
  const currentMinute = readingMinute(airQuality.current.timestamp);
  const firstStep = plan?.routine.find((step) => {
    const start = routineStartMinute(step.timeWindow);
    return start !== null && (currentMinute === null || start > currentMinute);
  });
  const items: ActionItem[] = [
    {
      key: "now",
      label: t(locale, "nowLabel"),
      text: airQuality.current.actionSentence,
      tone: "alert",
    },
  ];
  if (firstStep) {
    items.push({ key: "next", label: firstStep.timeWindow, text: firstStep.action, tone: "alert" });
  }
  if (
    airQuality.bestWindow &&
    (currentMinute === null || airQuality.bestWindow.endHour * 60 > currentMinute)
  ) {
    items.push({
      key: "window",
      label: t(locale, "bestWindowLabel"),
      text: `${t(locale, "goOutBetween")} ${airQuality.bestWindow.label}`,
      tone: "info",
    });
  }
  return items;
}

/** Answer-first strip of short action cards shown right under the live reading. */
export function ActionStrip(props: Props) {
  const items = buildItems(props);

  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {items.map((item) => (
        <li key={item.key} className="rounded-card bg-paper p-5 shadow-soft">
          <p
            className={`text-sm font-extrabold uppercase tracking-wide ${item.tone === "alert" ? "text-alert" : "text-brand"}`}
          >
            {item.label}
          </p>
          {item.key === "now" ? (
            <h2 id="verdict-heading" className="mt-1 text-base font-semibold text-ink">
              {item.text}
            </h2>
          ) : (
            <p className="mt-1 text-base font-semibold text-ink">{item.text}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
