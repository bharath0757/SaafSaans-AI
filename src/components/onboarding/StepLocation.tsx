import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";
import type { UserLocation } from "./types";
import { useCitySearch } from "@/hooks/useCitySearch";
import { useDeviceLocation } from "@/hooks/useDeviceLocation";
import { CitySearchResults } from "./CitySearchResults";

type LocationProps = {
  locale: Locale;
  location: UserLocation;
  onLocationChange: (loc: UserLocation) => void;
};

function GeolocationSelector({ locale, location, onLocationChange }: LocationProps) {
  const { locate, error } = useDeviceLocation(onLocationChange);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={locate}
          className="inline-flex min-h-touch items-center justify-center rounded-control bg-brand px-4 py-2 text-sm font-medium text-paper hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          {t(locale, "useLocation")}
        </button>
        <span className="text-sm font-medium text-ink">
          Selected: <span className="font-semibold">{location.name}</span> ({location.latitude},{" "}
          {location.longitude})
        </span>
      </div>
      {error && <p className="text-sm text-saffron">{error}</p>}
    </>
  );
}

function CitySearchSection({
  locale,
  locationName,
  onLocationChange,
}: {
  locale: Locale;
  locationName: string;
  onLocationChange: (loc: UserLocation) => void;
}) {
  const { query, results, searching, search, clear } = useCitySearch();

  return (
    <div className="space-y-2">
      <label htmlFor="city-search" className="block text-sm font-medium text-ink">
        {t(locale, "searchCity")}
      </label>
      <input
        id="city-search"
        type="search"
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder="e.g. Delhi, Mumbai, Bengaluru"
        className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink placeholder-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      />
      {searching && <p className="text-xs text-muted">{t(locale, "searching")}</p>}
      <CitySearchResults
        results={results}
        selectedName={locationName}
        onSelect={(loc) => {
          onLocationChange(loc);
          clear();
        }}
      />
    </div>
  );
}

/** Onboarding step for choosing a location by GPS or city search. */
export function StepLocation({ locale, location, onLocationChange }: LocationProps) {
  return (
    <div className="space-y-4">
      <GeolocationSelector
        locale={locale}
        location={location}
        onLocationChange={onLocationChange}
      />
      <CitySearchSection
        locale={locale}
        locationName={location.name}
        onLocationChange={onLocationChange}
      />
      <p className="text-xs text-muted">{t(locale, "privacyNote")}</p>
    </div>
  );
}
