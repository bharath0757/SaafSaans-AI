"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/dictionaries";
import { t } from "@/i18n/dictionaries";
import { AppShell } from "@/components/AppShell";
import { LanguageSwitcher } from "@/components/navigation/LanguageSwitcher";
import { HeaderSearch } from "@/components/navigation/HeaderSearch";
import { OfflineNotice } from "@/components/feedback/OfflineNotice";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { ErrorState } from "@/components/feedback/ErrorState";
import { DashboardContent } from "@/components/dashboard/DashboardContent";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { ChatDrawer } from "@/components/chat/ChatDrawer";
import {
  type UserLocation,
  DEFAULT_LOCATION,
  DEFAULT_PROFILE,
} from "@/components/onboarding/types";
import type { HouseholdProfile } from "@/domain/actions";
import { householdProfileSchema } from "@/domain/household-profile";
import { useDeviceLocation } from "@/hooks/useDeviceLocation";
import { STORAGE_KEYS, readStored, userLocationSchema, writeStored } from "@/lib/stored-state";
import { useDashboardData, type PlanResponse } from "@/hooks/useDashboardData";
import type { AirQualitySummary } from "@/services/air-quality";

const emptySubscribe = () => () => {};

const getStoredProfile = (): HouseholdProfile =>
  readStored(STORAGE_KEYS.profile, householdProfileSchema, DEFAULT_PROFILE);

const getStoredLocation = (): UserLocation =>
  readStored(STORAGE_KEYS.location, userLocationSchema, DEFAULT_LOCATION);

function ChatLauncherButton({ locale, onClick }: { locale: Locale; onClick: () => void }) {
  const label = t(locale, "askSaafSaans");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} — ${t(locale, "chatTitle")}`}
      className="fixed bottom-6 right-6 z-40 flex min-h-touch items-center rounded-full bg-brand px-5 py-3 text-sm font-bold text-paper shadow-soft hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 md:static md:z-auto md:shadow-none print:hidden"
    >
      <span aria-hidden="true" className="mr-2">
        💬
      </span>
      {label}
    </button>
  );
}

type DashboardViewProps = {
  isClient: boolean;
  loading: boolean;
  error: string | null;
  airQuality: AirQualitySummary | null;
  planData: PlanResponse | null;
  location: UserLocation;
  locale: Locale;
  refetch: () => void;
  onReset: () => void;
  onOpenOnboarding: () => void;
  onLocateMe: () => void;
  locateError: string | null;
};

function DashboardView({
  isClient,
  loading,
  error,
  airQuality,
  planData,
  location,
  locale,
  refetch,
  onReset,
  onOpenOnboarding,
  onLocateMe,
  locateError,
}: DashboardViewProps) {
  if (!isClient || (loading && !airQuality)) {
    return <LoadingSkeleton locale={locale} />;
  }
  if (error && !airQuality) {
    return (
      <ErrorState message={error} locale={locale} onRetry={refetch} onResetToDefault={onReset} />
    );
  }
  if (!airQuality) return null;
  return (
    <DashboardContent
      airQuality={airQuality}
      planData={planData}
      locationName={location.name}
      locale={locale}
      onEditLocation={onOpenOnboarding}
      onEditRoutine={onOpenOnboarding}
      onLocateMe={onLocateMe}
      locateError={locateError}
    />
  );
}

function useHomeState() {
  const [locale, setLocale] = useState<Locale>("en");
  const [profile, setProfile] = useState<HouseholdProfile>(getStoredProfile);
  const [location, setLocation] = useState<UserLocation>(getStoredLocation);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const handleReset = useCallback(() => {
    setLocation(DEFAULT_LOCATION);
    setProfile(DEFAULT_PROFILE);
  }, []);

  const handleLocationSelect = useCallback((newLocation: UserLocation) => {
    setLocation(newLocation);
    writeStored(STORAGE_KEYS.location, newLocation);
  }, []);

  const device = useDeviceLocation(handleLocationSelect);

  const handleOnboardingComplete = useCallback(
    (newProfile: HouseholdProfile, newLoc: UserLocation) => {
      setProfile(newProfile);
      setLocation(newLoc);
      setShowOnboarding(false);
    },
    [],
  );

  return {
    locale,
    setLocale,
    profile,
    location,
    showOnboarding,
    setShowOnboarding,
    isChatOpen,
    setIsChatOpen,
    isClient,
    handleReset,
    handleLocationSelect,
    locate: device.locate,
    locateError: device.error,
    handleOnboardingComplete,
  };
}

type HomeState = ReturnType<typeof useHomeState>;

/** Chat drawer and onboarding dialog: the two overlays the home page can open. */
function HomeOverlays({
  state,
  planContext,
  canCloseOnboarding,
}: {
  state: HomeState;
  planContext: PlanResponse["plan"] | undefined;
  canCloseOnboarding: boolean;
}) {
  return (
    <>
      <ChatDrawer
        isOpen={state.isChatOpen}
        onClose={() => state.setIsChatOpen(false)}
        locale={state.locale}
        planContext={planContext}
      />

      {state.showOnboarding && (
        <OnboardingWizard
          locale={state.locale}
          initialProfile={state.profile}
          initialLocation={state.location}
          canClose={canCloseOnboarding}
          onClose={() => state.setShowOnboarding(false)}
          onComplete={state.handleOnboardingComplete}
        />
      )}
    </>
  );
}

/** Home page: the location-aware air-quality dashboard with plan, onboarding and chat. */
export default function HomePage() {
  const state = useHomeState();
  const { airQuality, planData, loading, error, refetch } = useDashboardData(
    state.location,
    state.profile,
  );

  return (
    <AppShell
      locale={state.locale}
      search={
        <HeaderSearch
          locale={state.locale}
          selectedName={state.location.name}
          onSelect={state.handleLocationSelect}
        />
      }
      headerAction={
        <>
          <LanguageSwitcher currentLocale={state.locale} onLocaleChange={state.setLocale} />
          <ChatLauncherButton locale={state.locale} onClick={() => state.setIsChatOpen(true)} />
        </>
      }
    >
      <OfflineNotice locale={state.locale} />

      <DashboardView
        isClient={state.isClient}
        loading={loading}
        error={error}
        airQuality={airQuality}
        planData={planData}
        location={state.location}
        locale={state.locale}
        refetch={refetch}
        onReset={state.handleReset}
        onOpenOnboarding={() => state.setShowOnboarding(true)}
        onLocateMe={state.locate}
        locateError={state.locateError}
      />

      <HomeOverlays
        state={state}
        planContext={planData?.plan}
        canCloseOnboarding={Boolean(airQuality)}
      />
    </AppShell>
  );
}
