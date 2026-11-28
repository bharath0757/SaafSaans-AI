import { useCallback, useRef, useState } from "react";
import type { GeocodedCity } from "@/services/geocoding";

const MIN_QUERY_LENGTH = 2;

async function fetchCityResults(query: string): Promise<GeocodedCity[]> {
  try {
    const response = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    return data.results || [];
  } catch {
    return [];
  }
}

export type CitySearch = {
  query: string;
  results: GeocodedCity[];
  searching: boolean;
  /** Update the query and look up matching cities (needs at least two characters). */
  search: (value: string) => void;
  /** Empty the box and the suggestions. */
  clear: () => void;
};

/**
 * City search against /api/geocode. Out-of-order replies are ignored, so a slow answer for an
 * old query can never overwrite the suggestions for the current one.
 */
export function useCitySearch(): CitySearch {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodedCity[]>([]);
  const [searching, setSearching] = useState(false);
  const latest = useRef(0);

  const search = useCallback((value: string) => {
    setQuery(value);
    setResults([]);
    const ticket = (latest.current += 1);
    if (value.trim().length < MIN_QUERY_LENGTH) {
      setSearching(false);
      return;
    }
    setSearching(true);
    void fetchCityResults(value).then((cities) => {
      if (ticket !== latest.current) return;
      setResults(cities);
      setSearching(false);
    });
  }, []);

  const clear = useCallback(() => {
    latest.current += 1;
    setQuery("");
    setResults([]);
    setSearching(false);
  }, []);

  return { query, results, searching, search, clear };
}
