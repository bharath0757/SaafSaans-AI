import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";
import { useCitySearch } from "@/hooks/useCitySearch";
import { CitySearchResults } from "@/components/onboarding/CitySearchResults";
import type { UserLocation } from "@/components/onboarding/types";

type Props = {
  locale: Locale;
  /** Name of the place currently shown, highlighted in the suggestions. */
  selectedName: string;
  onSelect: (location: UserLocation) => void;
};

/** Header search box: type a city or locality, pick a suggestion to switch the whole dashboard to it. */
export function HeaderSearch({ locale, selectedName, onSelect }: Props) {
  const { query, results, searching, search, clear } = useCitySearch();
  const label = t(locale, "searchAnyCity");

  return (
    <div className="relative w-full">
      <label htmlFor="header-city-search" className="sr-only">
        {label}
      </label>
      <input
        id="header-city-search"
        type="search"
        value={query}
        placeholder={label}
        onChange={(event) => search(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && clear()}
        className="h-11 w-full rounded-full border-2 border-line bg-paper px-5 text-sm font-semibold text-ink placeholder-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      />
      {searching && (
        <p role="status" className="sr-only">
          {t(locale, "searching")}
        </p>
      )}
      {results.length > 0 && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 rounded-card border border-line bg-paper p-2 shadow-soft">
          <CitySearchResults
            results={results}
            selectedName={selectedName}
            onSelect={(location) => {
              onSelect(location);
              clear();
            }}
          />
        </div>
      )}
    </div>
  );
}
