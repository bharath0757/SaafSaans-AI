import type { AqiBandKey } from "@/design/tokens";
import { mascotStateForBand, type MascotMood } from "./mascot-state";

type Props = {
  band: AqiBandKey;
  /** Width in px; the height keeps the 5:7 proportion. */
  size?: number;
  className?: string;
};

const INK = "#12304A";
const SKIN = "#F2C9A0";
const STRAP = "#9DB4C8";

const MOUTH: Record<MascotMood, string | null> = {
  happy: "M42 55q8 7 16 0",
  neutral: "M44 57h12",
  worried: null,
  distressed: null,
};

function Brows({ mood }: { mood: MascotMood }) {
  if (mood === "worried") {
    return (
      <path
        d="M34 35q6-3 11-1M66 35q-6-3-11-1"
        fill="none"
        stroke={INK}
        strokeWidth="2"
        strokeLinecap="round"
      />
    );
  }
  if (mood === "distressed") {
    return (
      <path d="M33 32l11 4M67 32l-11 4" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
    );
  }
  return null;
}

function Mask() {
  return (
    <g>
      <path d="M34 50 25 46M66 50l9-4" stroke={STRAP} strokeWidth="2" />
      <rect
        x="33"
        y="47"
        width="34"
        height="17"
        rx="7"
        fill="#FFFFFF"
        stroke={STRAP}
        strokeWidth="1.5"
      />
      <path d="M40 53h20M40 58h20" stroke="#D5E2EE" strokeWidth="1.5" />
    </g>
  );
}

function Mouth({ mood }: { mood: MascotMood }) {
  const d = MOUTH[mood];
  return d ? <path d={d} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" /> : null;
}

function Distress() {
  return (
    <>
      <path className="animate-sweat" d="M74 28q4 6 0 9q-4-3 0-9z" fill="#7CC4F2" />
      <circle className="animate-puff" cx="82" cy="52" r="3" fill="#FFFFFF" fillOpacity="0.6" />
      <circle
        className="animate-puff [animation-delay:1.4s]"
        cx="86"
        cy="60"
        r="2"
        fill="#FFFFFF"
        fillOpacity="0.6"
      />
    </>
  );
}

/**
 * Original friendly character that reacts to the air: relaxed in clean air, masked and
 * worried in smog. Purely decorative, so it is hidden from assistive technology.
 */
export function Mascot({ band, size = 120, className = "" }: Props) {
  const { mood, mask } = mascotStateForBand(band);

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-mood={mood}
      data-mask={mask}
      width={size}
      height={Math.round((size * 7) / 5)}
      viewBox="0 0 100 140"
      className={`decorative ${className}`}
    >
      <g className="animate-bob">
        <rect x="32" y="74" width="36" height="46" rx="14" fill="#1A6FC9" />
        <rect x="38" y="118" width="9" height="18" rx="4" fill={INK} />
        <rect x="53" y="118" width="9" height="18" rx="4" fill={INK} />
        <circle cx="50" cy="44" r="27" fill={SKIN} />
        <path d="M23 40q2-27 27-27t27 27q-10-12-27-12T23 40z" fill="#2B2B3A" />
        <g className="animate-blink">
          <circle cx="40" cy="43" r="3.2" fill={INK} />
          <circle cx="60" cy="43" r="3.2" fill={INK} />
        </g>
        <Brows mood={mood} />
        {mask ? <Mask /> : <Mouth mood={mood} />}
        {mood === "distressed" && <Distress />}
      </g>
    </svg>
  );
}
