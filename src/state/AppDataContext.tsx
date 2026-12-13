import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AirportCode, TravelDeal, TravelStyle } from '../types/deals';
import type { Itinerary } from '../types/itinerary';
import {
  DEFAULT_PREFERENCES,
  getPreferences,
  getSavedDeals,
  getUnlockedEntries,
  resetPreferences as resetStoredPreferences,
  saveUnlockedItinerary,
  setSavedDeals,
  updatePreferences,
  type SavedDeal,
  type UnlockedEntry,
  type UserPreferences,
} from '../lib/storage/appStorage';

interface AppData {
  /** False until persisted data has been read from storage. */
  hydrated: boolean;
  savedDeals: SavedDeal[];
  savedIds: ReadonlySet<string>;
  toggleSaved: (deal: TravelDeal) => void;
  removeSaved: (dealId: string) => void;
  unlocked: UnlockedEntry[];
  unlockedIds: ReadonlySet<string>;
  recordUnlock: (deal: TravelDeal, itinerary: Itinerary, transactionId?: string) => Promise<void>;
  /** Re-reads unlocked itineraries from storage (after a restore). */
  reloadUnlocked: () => Promise<void>;
  preferences: UserPreferences;
  setDefaultOrigin: (origin: AirportCode) => void;
  setLastBudget: (budgetHuf: number) => void;
  /** Remembers the budget and group size of the latest search for the next form. */
  rememberSearch: (budgetHuf: number, travelers: number) => void;
  setTravelStyle: (style: TravelStyle) => void;
  /** Saves onboarding answers and marks onboarding done (also used for "Kihagyás"). */
  completeOnboarding: (answers: OnboardingAnswers) => void;
  /** Factory preferences; onboarding shows again. Saved deals and purchases stay. */
  resetPreferences: () => void;
}

export type OnboardingAnswers = Partial<Pick<UserPreferences, 'defaultOrigin' | 'travelStyle' | 'lastBudgetHuf'>>;

const AppDataContext = createContext<AppData | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [savedDeals, setSavedDealsState] = useState<SavedDeal[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);

  // Latest saved list for writes, so rapid taps never persist a stale snapshot.
  const savedRef = useRef(savedDeals);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getSavedDeals(), getUnlockedEntries(), getPreferences()]).then(([saved, entries, prefs]) => {
      if (cancelled) return;
      savedRef.current = saved;
      setSavedDealsState(saved);
      setUnlocked(entries);
      setPreferences(prefs);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const commitSaved = useCallback((next: SavedDeal[]) => {
    savedRef.current = next;
    setSavedDealsState(next); // Optimistic: UI updates before the write lands.
    setSavedDeals(next).catch(() => undefined);
  }, []);

  const toggleSaved = useCallback(
    (deal: TravelDeal) => {
      const current = savedRef.current;
      const exists = current.some((s) => s.deal.id === deal.id);
      commitSaved(
        exists ? current.filter((s) => s.deal.id !== deal.id) : [{ deal, savedAt: Date.now() }, ...current],
      );
    },
    [commitSaved],
  );

  const removeSaved = useCallback(
    (dealId: string) => commitSaved(savedRef.current.filter((s) => s.deal.id !== dealId)),
    [commitSaved],
  );

  const recordUnlock = useCallback(async (deal: TravelDeal, itinerary: Itinerary, transactionId?: string) => {
    setUnlocked(await saveUnlockedItinerary(deal, itinerary, transactionId));
  }, []);

  const reloadUnlocked = useCallback(async () => {
    setUnlocked(await getUnlockedEntries());
  }, []);

  const patchPreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    updatePreferences(patch).catch(() => undefined);
  }, []);

  const setDefaultOrigin = useCallback((defaultOrigin: AirportCode) => patchPreferences({ defaultOrigin }), [patchPreferences]);
  const setLastBudget = useCallback((lastBudgetHuf: number) => patchPreferences({ lastBudgetHuf }), [patchPreferences]);
  const rememberSearch = useCallback(
    (lastBudgetHuf: number, lastTravelers: number) => patchPreferences({ lastBudgetHuf, lastTravelers }),
    [patchPreferences],
  );

  const setTravelStyle = useCallback((travelStyle: TravelStyle) => patchPreferences({ travelStyle }), [patchPreferences]);

  const completeOnboarding = useCallback(
    (answers: OnboardingAnswers) => patchPreferences({ ...answers, hasCompletedOnboarding: true }),
    [patchPreferences],
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    resetStoredPreferences().catch(() => undefined);
  }, []);

  const value = useMemo<AppData>(
    () => ({
      hydrated,
      savedDeals,
      savedIds: new Set(savedDeals.map((s) => s.deal.id)),
      toggleSaved,
      removeSaved,
      unlocked,
      unlockedIds: new Set(unlocked.map((e) => e.dealId)),
      recordUnlock,
      reloadUnlocked,
      preferences,
      setDefaultOrigin,
      setLastBudget,
      rememberSearch,
      setTravelStyle,
      completeOnboarding,
      resetPreferences,
    }),
    [
      hydrated,
      savedDeals,
      toggleSaved,
      removeSaved,
      unlocked,
      recordUnlock,
      reloadUnlocked,
      preferences,
      setDefaultOrigin,
      setLastBudget,
      rememberSearch,
      setTravelStyle,
      completeOnboarding,
      resetPreferences,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppData {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used inside <AppDataProvider>');
  return value;
}
