/**
 * India National Air Quality Index (NAQI) band model.
 * Breakpoints follow CPCB National AQI categories (0–500).
 * Full pollutant sub-index math lands in Phase 2 (`pollutants.ts`).
 * @see docs/ASSUMPTIONS.md
 */

import { tokens, type AqiBandKey } from "@/design/tokens";
import { MAX_AQI, MIN_AQI } from "./constants/breakpoints";

export { MAX_AQI };

export type AqiBand = {
  key: AqiBandKey;
  label: string;
  icon: string;
  color: string;
  min: number;
  max: number;
};

const BAND_ORDER: AqiBandKey[] = ["good", "satisfactory", "moderate", "poor", "veryPoor", "severe"];

/**
 * Clamp an AQI value to the displayable National AQI range.
 */
export function clampAqi(value: number): number {
  if (!Number.isFinite(value)) return MIN_AQI;
  return Math.min(MAX_AQI, Math.max(MIN_AQI, Math.round(value)));
}

const BANDS: readonly AqiBand[] = BAND_ORDER.map((key) => ({ key, ...tokens.aqi[key] }));

/**
 * Resolve the National AQI band for a numeric index.
 * The value is clamped and rounded first, so every input maps to exactly one band.
 */
export function getAqiBand(aqi: number): AqiBand {
  const value = clampAqi(aqi);
  return BANDS.reduce((current, band) => (value > current.max ? band : current));
}

/**
 * True when the band warrants a persistent alert banner (Poor or worse).
 */
export function isAlertBand(band: AqiBandKey): boolean {
  return band === "poor" || band === "veryPoor" || band === "severe";
}

/**
 * Position of an AQI value on the 0–500 ladder as a fraction (0–1).
 */
export function aqiLadderPosition(aqi: number): number {
  return clampAqi(aqi) / MAX_AQI;
}

/**
 * One-sentence action hint for the current band (generic; personalised in Phase 4).
 */
export function defaultActionForBand(band: AqiBandKey): string {
  switch (band) {
    case "good":
      return "Air is good — outdoor activity is fine for most people.";
    case "satisfactory":
      return "Air is acceptable — sensitive groups may prefer shorter outdoor time.";
    case "moderate":
      return "Limit long outdoor exertion; prefer indoor exercise if you feel symptoms.";
    case "poor":
      return "Keep children and elders indoors when possible; wear a well-fitted mask outside.";
    case "veryPoor":
      return "Keep children indoors when possible. Prefer closed windows and a purifier if you have one.";
    case "severe":
      return "Stay indoors. Avoid outdoor exercise and unnecessary trips until air improves.";
  }
}

/** All National AQI bands, ordered from Good to Severe. */
export function listAqiBands(): AqiBand[] {
  return BAND_ORDER.map((key) => ({ key, ...tokens.aqi[key] }));
}
