/**
 * Design tokens — single source of colour, type, space and radii.
 * AQI colours step in lightness so severity order survives colour-vision deficiency.
 * @see docs/DESIGN.md (Phase 4) and SCAQMD accessible AQI scale.
 */

export const tokens = {
  colors: {
    fog: "#F1F7FC",
    paper: "#FFFFFF",
    ink: "#12304A",
    muted: "#4A6277",
    line: "#DCE6F0",
    brand: "#1A6FC9",
    /** Rose used for "needs attention" labels. */
    alert: "#C2365F",
    saffron: "#8F4A00",
  },
  dark: {
    fog: "#0B1622",
    paper: "#12283A",
    ink: "#E8F0F6",
    muted: "#A9BCCB",
    line: "#26405A",
    brand: "#6DB3F2",
    alert: "#FF9DB5",
    saffron: "#E09A4A",
  },
  highContrast: {
    border: "ButtonBorder",
    text: "CanvasText",
    background: "Canvas",
    highlight: "Highlight",
    muted: "GrayText",
  },
  /**
   * India National AQI bands. Colour + lightness ramp + distinct shape icon name.
   * Never rely on colour alone — always pair with band label and icon.
   */
  aqi: {
    good: { color: "#30A85C", label: "Good", icon: "circle", min: 0, max: 50 },
    satisfactory: {
      color: "#6B9018",
      label: "Satisfactory",
      icon: "diamond",
      min: 51,
      max: 100,
    },
    moderate: {
      color: "#8A6200",
      label: "Moderate",
      icon: "triangle",
      min: 101,
      max: 200,
    },
    poor: { color: "#9A3800", label: "Poor", icon: "square", min: 201, max: 300 },
    veryPoor: {
      color: "#701028",
      label: "Very poor",
      icon: "hexagon",
      min: 301,
      max: 400,
    },
    severe: {
      color: "#3A0810",
      label: "Severe",
      icon: "octagon",
      min: 401,
      max: 500,
    },
  },
  /**
   * Hero surface per AQI band. Decorative tint only: the band name, icon and number carry the meaning.
   * White text must reach 4.5:1 on every one (asserted in tests/design).
   */
  hero: {
    good: "#1B7A4B",
    satisfactory: "#4C7A14",
    moderate: "#8A5A00",
    poor: "#B0461A",
    veryPoor: "#C2365F",
    severe: "#8E1B3A",
  },
  fonts: {
    /** Nunito (self-hosted, see src/app/fonts) with system fallbacks that cover Hindi and Telugu. */
    display: [
      "var(--font-nunito)",
      "system-ui",
      "Segoe UI",
      "Nirmala UI",
      "Noto Sans Devanagari",
      "Noto Sans Telugu",
      "sans-serif",
    ],
    sans: [
      "var(--font-nunito)",
      "system-ui",
      "Segoe UI",
      "Nirmala UI",
      "Roboto",
      "Noto Sans",
      "Noto Sans Devanagari",
      "Noto Sans Telugu",
      "sans-serif",
    ],
  },
  /** Modular scale ≈ 1.25 */
  fontSize: {
    xs: ["0.8rem", { lineHeight: "1.4" }],
    sm: ["0.9rem", { lineHeight: "1.45" }],
    base: ["1.0625rem", { lineHeight: "1.6" }],
    lg: ["1.25rem", { lineHeight: "1.5" }],
    xl: ["1.563rem", { lineHeight: "1.35" }],
    "2xl": ["1.953rem", { lineHeight: "1.25" }],
    "3xl": ["2.441rem", { lineHeight: "1.2" }],
  },
  spacing: {
    "0": "0px",
    "1": "4px",
    "2": "8px",
    "3": "12px",
    "4": "16px",
    "5": "20px",
    "6": "24px",
    "8": "32px",
    "10": "40px",
    "12": "48px",
    "16": "64px",
  },
  radii: {
    control: "12px",
    surface: "20px",
    card: "24px",
  },
  shadows: {
    soft: "0 10px 40px rgba(18, 48, 74, 0.10)",
  },
  focus: {
    ringWidth: "3px",
    ringOffset: "3px",
    ringColor: "#1A6FC9",
  },
} as const;

export type AqiBandKey = keyof typeof tokens.aqi;
