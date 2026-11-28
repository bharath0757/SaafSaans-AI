import { useCallback, useState } from "react";
import type { UserLocation } from "@/components/onboarding/types";

/** One decimal place is about 10 km: precise enough for air quality, coarse enough for privacy. */
const COORD_PRECISION_FACTOR = 10;

const round = (degrees: number): number =>
  Math.round(degrees * COORD_PRECISION_FACTOR) / COORD_PRECISION_FACTOR;

export type DeviceLocation = {
  /** Ask the browser for the device position and report it, rounded, to the callback. */
  locate: () => void;
  /** A short message when the position could not be read, otherwise null. */
  error: string | null;
};

/** Use the device's position as the location. The browser asks for permission when `locate` runs. */
export function useDeviceLocation(onLocation: (location: UserLocation) => void): DeviceLocation {
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser");
      return;
    }
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) =>
        onLocation({
          name: "Current Location",
          latitude: round(position.coords.latitude),
          longitude: round(position.coords.longitude),
        }),
      () => setError("Unable to retrieve location"),
    );
  }, [onLocation]);

  return { locate, error };
}
