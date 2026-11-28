import type { AqiBandKey } from "@/design/tokens";

export type MascotMood = "happy" | "neutral" | "worried" | "distressed";

export type MascotState = {
  readonly mood: MascotMood;
  /** Whether the character wears a mask (poor air and worse). */
  readonly mask: boolean;
};

const STATES: Readonly<Record<AqiBandKey, MascotState>> = {
  good: { mood: "happy", mask: false },
  satisfactory: { mood: "happy", mask: false },
  moderate: { mood: "neutral", mask: false },
  poor: { mood: "worried", mask: true },
  veryPoor: { mood: "distressed", mask: true },
  severe: { mood: "distressed", mask: true },
};

/** How the mascot looks for an AQI band: relaxed in clean air, masked and worried in smog. */
export function mascotStateForBand(band: AqiBandKey): MascotState {
  return STATES[band];
}
