import { Mascot } from "@/components/visual/Mascot";
import type { AqiBandKey } from "@/design/tokens";
import { tokens } from "@/design/tokens";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";

type Props = { locale: Locale };

const EXAMPLE_BANDS: readonly AqiBandKey[] = ["good", "poor", "veryPoor"];

/** Shows how the mascot changes with the air, so the character on the reading card makes sense. */
export function FamilyMoods({ locale }: Props) {
  return (
    <section aria-labelledby="family-heading" className="rounded-card bg-paper p-6 shadow-soft">
      <h2 id="family-heading" className="text-2xl font-bold text-ink">
        {t(locale, "familyFeelsTitle")}
      </h2>
      <p className="mt-1 text-base font-semibold text-muted">{t(locale, "familyFeelsDesc")}</p>
      <ul className="mt-5 flex justify-around text-center">
        {EXAMPLE_BANDS.map((band) => (
          <li key={band} className="flex flex-col items-center gap-2">
            <Mascot band={band} size={78} />
            <p className="text-sm font-bold text-ink">{tokens.aqi[band].label}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
