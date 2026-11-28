import type { Locale } from "@/i18n/dictionaries";

const ISO_LOCAL = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})T(?<hour>\d{2}):(?<minute>\d{2})/;

const INTL_LOCALE: Record<Locale, string> = { en: "en-IN", hi: "hi-IN", te: "te-IN" };

/**
 * Turn an Open-Meteo local timestamp ("2026-11-19T14:00") into short, readable text
 * ("19 Nov, 2:00 pm"). The value is already the place's local time, so no timezone shift
 * is applied. Anything that is not an ISO timestamp is returned unchanged.
 */
export function formatObservationTime(raw: string, locale: Locale = "en"): string {
  const parts = ISO_LOCAL.exec(raw)?.groups;
  if (!parts) return raw;
  const month = Number(parts.month);
  const hour = Number(parts.hour);
  const date = new Date(
    Date.UTC(Number(parts.year), month - 1, Number(parts.day), hour, Number(parts.minute)),
  );
  if (date.getUTCMonth() !== month - 1 || date.getUTCHours() !== hour) return raw;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}
